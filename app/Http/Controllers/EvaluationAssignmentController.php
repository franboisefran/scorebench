<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Actions\Evaluation\SubmitEvaluationAction;
use App\Domain\Evaluation\Exceptions\EvaluationWorkflowException;
use App\Domain\Evaluation\Exceptions\InvalidFormulaException;
use App\Enums\AssignmentStatus;
use App\Enums\ChallengeStatus;
use App\Http\Requests\Evaluations\SubmitEvaluationRequest;
use App\Models\EvaluationAssignment;
use App\Support\PaginationPayload;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class EvaluationAssignmentController extends Controller
{
    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', EvaluationAssignment::class);

        $user = $request->user();
        $search = mb_substr(trim((string) $request->query('search', '')), 0, 100);
        $statusFilter = AssignmentStatus::tryFrom((string) $request->query('status', ''))?->value ?? 'all';

        $baseScope = EvaluationAssignment::query();

        if ($user->isEvaluator()) {
            $baseScope->where('evaluator_id', $user->id);
        }

        $rawStatusCounts = (clone $baseScope)
            ->selectRaw('status, COUNT(*) as aggregate')
            ->groupBy('status')
            ->pluck('aggregate', 'status');

        $statusCounts = [
            'all' => (int) $rawStatusCounts->sum(),
            AssignmentStatus::PENDING->value => (int) ($rawStatusCounts[AssignmentStatus::PENDING->value] ?? 0),
            AssignmentStatus::COMPLETED->value => (int) ($rawStatusCounts[AssignmentStatus::COMPLETED->value] ?? 0),
        ];

        $query = (clone $baseScope)
            ->with([
                'challenge:id,title,slug,status,blind_review',
                'submission:id,title,candidate_id,submitted_at',
                'submission.candidate:id,name',
                'evaluator:id,name',
            ]);

        if ($statusFilter !== 'all') {
            $query->where('status', $statusFilter);
        }

        if ($search !== '') {
            $pattern = "%{$search}%";

            $query->where(static function ($q) use ($pattern, $user): void {
                $q->whereHas('challenge', static fn ($challengeQuery) => $challengeQuery->whereLike('title', $pattern, caseSensitive: false))
                    ->orWhereHas('submission', static fn ($submissionQuery) => $submissionQuery->whereLike('title', $pattern, caseSensitive: false));

                if ($user->isAdmin()) {
                    $q->orWhereHas('evaluator', static fn ($evaluatorQuery) => $evaluatorQuery->whereLike('name', $pattern, caseSensitive: false))
                        ->orWhereHas('submission.candidate', static fn ($candidateQuery) => $candidateQuery->whereLike('name', $pattern, caseSensitive: false));
                } else {
                    $q->orWhere(static function ($nonBlindQuery) use ($pattern): void {
                        $nonBlindQuery
                            ->whereHas('challenge', static fn ($challengeQuery) => $challengeQuery->where(static function ($visibilityQuery): void {
                                $visibilityQuery
                                    ->where('blind_review', false)
                                    ->orWhere('status', ChallengeStatus::CLOSED->value);
                            }))
                            ->whereHas('submission.candidate', static fn ($candidateQuery) => $candidateQuery->whereLike('name', $pattern, caseSensitive: false));
                    });
                }
            });
        }

        $paginator = $query
            ->orderByRaw('CASE WHEN status = ? THEN 0 ELSE 1 END', [AssignmentStatus::PENDING->value])
            ->latest('id')
            ->paginate(12)
            ->withQueryString()
            ->through(static function (EvaluationAssignment $assignment) use ($user): array {
                $isBlind = $assignment->challenge->isBlindFor($user);

                return [
                    'id' => $assignment->id,
                    'status' => $assignment->status->value,
                    'status_label' => $assignment->status->label(),
                    'computed_score' => $assignment->computed_score,
                    'completed_at' => $assignment->completed_at?->toIso8601String(),
                    'is_blind' => $isBlind,
                    'challenge' => [
                        'id' => $assignment->challenge->id,
                        'title' => $assignment->challenge->title,
                        'slug' => $assignment->challenge->slug,
                        'status' => $assignment->challenge->status->value,
                        'status_label' => $assignment->challenge->status->label(),
                    ],
                    'submission' => [
                        'id' => $assignment->submission->id,
                        'title' => $assignment->submission->title,
                        'candidate_name' => $isBlind
                            ? $assignment->submission->maskedCandidateLabel()
                            : $assignment->submission->candidate->name,
                        'submitted_at' => $assignment->submission->submitted_at->toIso8601String(),
                    ],
                    'evaluator' => [
                        'id' => $assignment->evaluator->id,
                        'name' => $assignment->evaluator->name,
                    ],
                ];
            });

        return Inertia::render('evaluations/index', [
            'assignments' => PaginationPayload::from($paginator),
            'statusCounts' => $statusCounts,
            'filters' => [
                'search' => $search,
                'status' => $statusFilter,
            ],
        ]);
    }

    public function show(Request $request, EvaluationAssignment $assignment): Response
    {
        Gate::authorize('view', $assignment);

        $assignment->load([
            'challenge.criteria',
            'submission.candidate:id,name',
            'evaluator:id,name',
            'scores.criterion:id,key,name',
        ]);

        $user = $request->user();
        $isBlind = $assignment->challenge->isBlindFor($user);

        return Inertia::render('evaluations/show', [
            'assignment' => [
                'id' => $assignment->id,
                'status' => $assignment->status->value,
                'status_label' => $assignment->status->label(),
                'computed_score' => $assignment->computed_score,
                'feedback' => $assignment->feedback,
                'completed_at' => $assignment->completed_at?->toIso8601String(),
                'evaluator' => [
                    'id' => $assignment->evaluator->id,
                    'name' => $assignment->evaluator->name,
                ],
                'scores' => $assignment->scores->map(static fn ($score): array => [
                    'criterion_id' => $score->criterion_id,
                    'criterion_key' => $score->criterion->key,
                    'criterion_name' => $score->criterion->name,
                    'score' => $score->score,
                    'comment' => $score->comment,
                ]),
            ],
            'challenge' => [
                'id' => $assignment->challenge->id,
                'title' => $assignment->challenge->title,
                'slug' => $assignment->challenge->slug,
                'formula' => $assignment->challenge->formula,
                'blind_review' => $assignment->challenge->blind_review,
                'is_blind' => $isBlind,
                'status' => $assignment->challenge->status->value,
                'status_label' => $assignment->challenge->status->label(),
                'briefing' => $assignment->challenge->hasBriefing() ? [
                    'name' => $assignment->challenge->briefing_original_name ?? basename((string) $assignment->challenge->briefing_path),
                    'size' => $assignment->challenge->briefing_size,
                    'download_url' => route('challenges.briefing', $assignment->challenge),
                ] : null,
                'criteria' => $assignment->challenge->criteria->map(static fn ($criterion): array => [
                    'id' => $criterion->id,
                    'name' => $criterion->name,
                    'key' => $criterion->key,
                    'min_score' => $criterion->min_score,
                    'max_score' => $criterion->max_score,
                    'sort_order' => $criterion->sort_order,
                ]),
            ],
            'submission' => [
                'id' => $assignment->submission->id,
                'title' => $assignment->submission->title,
                'repository_url' => $isBlind ? null : $assignment->submission->repository_url,
                'tech_stack' => $assignment->submission->tech_stack,
                'demo_url' => $isBlind ? null : $assignment->submission->demo_url,
                'archive' => $assignment->submission->hasArchive() ? [
                    'name' => $isBlind
                        ? sprintf('submissao-%d.zip', $assignment->submission->id)
                        : ($assignment->submission->archive_original_name ?? basename((string) $assignment->submission->archive_path)),
                    'size' => $assignment->submission->archive_size,
                    'download_url' => route('submissions.archive', $assignment->submission),
                ] : null,
                'notes' => $assignment->submission->notes,
                'submitted_at' => $assignment->submission->submitted_at->toIso8601String(),
                'candidate_name' => $isBlind
                    ? $assignment->submission->maskedCandidateLabel()
                    : $assignment->submission->candidate->name,
                'is_blind' => $isBlind,
            ],
            'canEvaluate' => $user->can('evaluate', $assignment),
        ]);
    }

    public function submit(
        SubmitEvaluationRequest $request,
        EvaluationAssignment $assignment,
        SubmitEvaluationAction $submitEvaluation,
    ): RedirectResponse {
        $validated = $request->validated();

        /** @var array<string, float> $scores */
        $scores = [];
        foreach ($validated['scores'] as $key => $value) {
            $scores[(string) $key] = (float) $value;
        }

        /** @var array<string, ?string> $comments */
        $comments = [];
        foreach ($validated['comments'] ?? [] as $key => $value) {
            $comments[(string) $key] = $value !== null ? (string) $value : null;
        }

        try {
            $submitEvaluation->execute(
                assignment: $assignment,
                scoresByCriterionKey: $scores,
                feedback: $validated['feedback'] ?? null,
                commentsByCriterionKey: $comments,
            );
        } catch (EvaluationWorkflowException|InvalidFormulaException $exception) {
            throw ValidationException::withMessages(['scores' => $exception->getMessage()]);
        }

        return to_route('evaluations.show', $assignment);
    }
}
