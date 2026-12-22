<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Actions\Challenges\CreateChallengeAction;
use App\Actions\Challenges\UpdateChallengeAction;
use App\Domain\Evaluation\Data\CriterionInput;
use App\Domain\Evaluation\Exceptions\ChallengeException;
use App\Domain\Evaluation\Exceptions\InvalidAllocationException;
use App\Domain\Evaluation\Exceptions\InvalidFormulaException;
use App\Enums\ChallengeDifficulty;
use App\Enums\ChallengeStatus;
use App\Enums\InvitationStatus;
use App\Enums\SubmissionFormat;
use App\Enums\UserRole;
use App\Http\Requests\Challenges\StoreChallengeRequest;
use App\Http\Requests\Challenges\UpdateChallengeRequest;
use App\Models\Challenge;
use App\Models\EvaluatorInvitation;
use App\Models\Submission;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ChallengeController extends Controller
{
    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', Challenge::class);

        $user = $request->user();

        $query = Challenge::query()
            ->withCount(['criteria', 'submissions', 'evaluators'])
            ->latest('id');

        if ($user->isEvaluator()) {
            $query->where('status', '!=', ChallengeStatus::DRAFT->value)
                ->whereHas('evaluators', static fn ($q) => $q->whereKey($user->id));
        } elseif ($user->isCandidate()) {
            $query->where('status', '!=', ChallengeStatus::DRAFT->value);
        }

        $challenges = $query->get()->map(static fn (Challenge $challenge): array => [
            'id' => $challenge->id,
            'title' => $challenge->title,
            'slug' => $challenge->slug,
            'description' => $challenge->description,
            'track' => $challenge->track,
            'difficulty' => $challenge->difficulty?->value,
            'difficulty_label' => $challenge->difficulty?->label(),
            'allowed_languages' => $challenge->allowed_languages ?? [],
            'submission_format' => ($challenge->submission_format ?? SubmissionFormat::BOTH)->value,
            'submission_deadline' => $challenge->submission_deadline?->toIso8601String(),
            'has_briefing' => $challenge->hasBriefing(),
            'status' => $challenge->status->value,
            'status_label' => $challenge->status->label(),
            'evaluators_per_submission' => $challenge->evaluators_per_submission,
            'criteria_count' => $challenge->criteria_count,
            'submissions_count' => $challenge->submissions_count,
            'evaluators_count' => $challenge->evaluators_count,
            'created_at' => $challenge->created_at?->toIso8601String(),
        ]);

        return Inertia::render('challenges/index', [
            'challenges' => $challenges,
            'canCreate' => $user->can('create', Challenge::class),
        ]);
    }

    public function create(): Response
    {
        Gate::authorize('create', Challenge::class);

        $evaluators = User::query()
            ->where('role', UserRole::EVALUATOR->value)
            ->orderBy('name')
            ->get(['id', 'name', 'email']);

        return Inertia::render('challenges/create', [
            'evaluators' => $evaluators,
            'availableStatuses' => [
                ['value' => ChallengeStatus::DRAFT->value, 'label' => ChallengeStatus::DRAFT->label()],
                ['value' => ChallengeStatus::OPEN->value, 'label' => ChallengeStatus::OPEN->label()],
            ],
            'difficultyOptions' => array_map(
                static fn (ChallengeDifficulty $difficulty): array => [
                    'value' => $difficulty->value,
                    'label' => $difficulty->label(),
                ],
                ChallengeDifficulty::cases(),
            ),
            'submissionFormatOptions' => array_map(
                static fn (SubmissionFormat $format): array => [
                    'value' => $format->value,
                    'label' => $format->label(),
                ],
                SubmissionFormat::cases(),
            ),
        ]);
    }

    public function store(StoreChallengeRequest $request, CreateChallengeAction $createChallenge): RedirectResponse
    {
        $validated = $request->validated();

        $criteria = array_values(array_map(
            static fn (array $criterion, int $index): CriterionInput => new CriterionInput(
                name: (string) $criterion['name'],
                key: (string) $criterion['key'],
                minScore: (float) $criterion['min_score'],
                maxScore: (float) $criterion['max_score'],
                sortOrder: isset($criterion['sort_order']) ? (int) $criterion['sort_order'] : $index + 1,
            ),
            $validated['criteria'],
            array_keys($validated['criteria']),
        ));

        $evaluatorIds = array_values(array_map(
            static fn (mixed $id): int => (int) $id,
            $validated['evaluator_ids'] ?? [],
        ));

        $status = $request->enum('status', ChallengeStatus::class) ?? ChallengeStatus::DRAFT;
        $difficulty = $request->enum('difficulty', ChallengeDifficulty::class);
        $submissionFormat = $request->enum('submission_format', SubmissionFormat::class) ?? SubmissionFormat::BOTH;
        $submissionDeadline = ! empty($validated['submission_deadline'])
            ? Carbon::parse((string) $validated['submission_deadline'])
            : null;

        $briefingPath = null;
        $briefingOriginalName = null;
        $briefingSize = null;

        if ($request->hasFile('briefing')) {
            $file = $request->file('briefing');
            $briefingPath = $file->store('challenges/briefings');
            $briefingOriginalName = $file->getClientOriginalName();
            $briefingSize = $file->getSize() ?: null;
        }

        try {
            $challenge = $createChallenge->execute(
                creator: $request->user(),
                title: (string) $validated['title'],
                formula: (string) $validated['formula'],
                criteria: $criteria,
                description: $validated['description'] ?? null,
                evaluatorsPerSubmission: (int) $validated['evaluators_per_submission'],
                status: $status,
                evaluatorIds: $evaluatorIds,
                track: $validated['track'] ?? null,
                difficulty: $difficulty,
                allowedLanguages: $validated['allowed_languages'] ?? null,
                submissionFormat: $submissionFormat,
                submissionDeadline: $submissionDeadline,
                starterUrl: $validated['starter_url'] ?? null,
                briefingPath: $briefingPath,
                briefingOriginalName: $briefingOriginalName,
                briefingSize: $briefingSize,
            );
        } catch (InvalidFormulaException $exception) {
            if ($briefingPath !== null) {
                Storage::delete($briefingPath);
            }

            throw ValidationException::withMessages(['formula' => $exception->getMessage()]);
        } catch (InvalidAllocationException $exception) {
            if ($briefingPath !== null) {
                Storage::delete($briefingPath);
            }

            throw ValidationException::withMessages(['evaluators_per_submission' => $exception->getMessage()]);
        } catch (ChallengeException $exception) {
            if ($briefingPath !== null) {
                Storage::delete($briefingPath);
            }

            throw ValidationException::withMessages(['criteria' => $exception->getMessage()]);
        }

        return to_route('challenges.show', $challenge);
    }

    public function show(Request $request, Challenge $challenge): Response
    {
        Gate::authorize('view', $challenge);

        $user = $request->user();
        $challenge->load(['criteria', 'creator:id,name']);
        $challenge->loadCount(['submissions', 'evaluators', 'assignments']);

        $mySubmission = $user->isCandidate()
            ? $challenge->submissions()
                ->where('candidate_id', $user->id)
                ->first([
                    'id',
                    'title',
                    'repository_url',
                    'tech_stack',
                    'demo_url',
                    'archive_path',
                    'archive_original_name',
                    'archive_size',
                    'notes',
                    'submitted_at',
                ])
            : null;

        $submissionFormat = $challenge->submission_format ?? SubmissionFormat::BOTH;

        return Inertia::render('challenges/show', [
            'challenge' => [
                'id' => $challenge->id,
                'title' => $challenge->title,
                'slug' => $challenge->slug,
                'description' => $challenge->description,
                'track' => $challenge->track,
                'difficulty' => $challenge->difficulty?->value,
                'difficulty_label' => $challenge->difficulty?->label(),
                'allowed_languages' => $challenge->allowed_languages ?? [],
                'submission_format' => $submissionFormat->value,
                'submission_format_label' => $submissionFormat->label(),
                'submission_deadline' => $challenge->submission_deadline?->toIso8601String(),
                'is_past_deadline' => $challenge->isPastDeadline(),
                'starter_url' => $challenge->starter_url,
                'briefing' => $challenge->hasBriefing() ? [
                    'name' => $challenge->briefing_original_name ?? basename((string) $challenge->briefing_path),
                    'size' => $challenge->briefing_size,
                    'download_url' => route('challenges.briefing', $challenge),
                ] : null,
                'formula' => $challenge->formula,
                'status' => $challenge->status->value,
                'status_label' => $challenge->status->label(),
                'evaluators_per_submission' => $challenge->evaluators_per_submission,
                'submissions_count' => $challenge->submissions_count,
                'evaluators_count' => $challenge->evaluators_count,
                'assignments_count' => $challenge->assignments_count,
                'creator' => $challenge->creator ? [
                    'id' => $challenge->creator->id,
                    'name' => $challenge->creator->name,
                ] : null,
                'criteria' => $challenge->criteria->map(static fn ($criterion): array => [
                    'id' => $criterion->id,
                    'name' => $criterion->name,
                    'key' => $criterion->key,
                    'min_score' => $criterion->min_score,
                    'max_score' => $criterion->max_score,
                    'sort_order' => $criterion->sort_order,
                ]),
                'evaluators' => $user->isAdmin()
                    ? $challenge->evaluators()->orderBy('name')->get(['users.id', 'users.name', 'users.email'])
                    : [],
                'invitations' => $user->isAdmin()
                    ? $challenge->invitations()
                        ->get()
                        ->map(static function (EvaluatorInvitation $invitation): array {
                            $isExpired = $invitation->status === InvitationStatus::PENDING && $invitation->isExpired();

                            return [
                                'id' => $invitation->id,
                                'name' => $invitation->name,
                                'email' => $invitation->email,
                                'status' => $isExpired ? 'expired' : $invitation->status->value,
                                'status_label' => $isExpired ? 'Expirado' : $invitation->status->label(),
                                'decline_reason' => $invitation->decline_reason,
                                'expires_at' => $invitation->expires_at->toIso8601String(),
                                'responded_at' => $invitation->responded_at?->toIso8601String(),
                                'created_at' => $invitation->created_at?->toIso8601String(),
                            ];
                        })
                        ->values()
                        ->all()
                    : [],
            ],
            'mySubmission' => $mySubmission ? [
                'id' => $mySubmission->id,
                'title' => $mySubmission->title,
                'repository_url' => $mySubmission->repository_url,
                'tech_stack' => $mySubmission->tech_stack,
                'demo_url' => $mySubmission->demo_url,
                'archive' => $mySubmission->hasArchive() ? [
                    'name' => $mySubmission->archive_original_name ?? basename((string) $mySubmission->archive_path),
                    'size' => $mySubmission->archive_size,
                    'download_url' => route('submissions.archive', $mySubmission),
                ] : null,
                'notes' => $mySubmission->notes,
                'submitted_at' => $mySubmission->submitted_at->toIso8601String(),
            ] : null,
            'permissions' => [
                'canUpdate' => $user->can('update', $challenge),
                'canAllocate' => $user->can('allocate', $challenge),
                'canSubmit' => $user->can('create', [Submission::class, $challenge]),
                'canViewRanking' => $user->can('viewRanking', $challenge),
            ],
        ]);
    }

    public function edit(Challenge $challenge): Response|RedirectResponse
    {
        Gate::authorize('update', $challenge);

        if ($challenge->status === ChallengeStatus::CLOSED) {
            return to_route('challenges.show', $challenge)
                ->withErrors(['status' => 'Desafios encerrados não podem mais ser editados.']);
        }

        $challenge->load(['criteria', 'evaluators:id']);

        $evaluators = User::query()
            ->where('role', UserRole::EVALUATOR->value)
            ->orderBy('name')
            ->get(['id', 'name', 'email']);

        $submissionFormat = $challenge->submission_format ?? SubmissionFormat::BOTH;

        return Inertia::render('challenges/edit', [
            'challenge' => [
                'id' => $challenge->id,
                'title' => $challenge->title,
                'slug' => $challenge->slug,
                'description' => $challenge->description,
                'track' => $challenge->track,
                'difficulty' => $challenge->difficulty?->value,
                'allowed_languages' => $challenge->allowed_languages ?? [],
                'submission_format' => $submissionFormat->value,
                'submission_deadline' => $challenge->submission_deadline?->format('Y-m-d\TH:i'),
                'starter_url' => $challenge->starter_url,
                'briefing' => $challenge->hasBriefing() ? [
                    'name' => $challenge->briefing_original_name ?? basename((string) $challenge->briefing_path),
                    'size' => $challenge->briefing_size,
                    'download_url' => route('challenges.briefing', $challenge),
                ] : null,
                'formula' => $challenge->formula,
                'evaluators_per_submission' => $challenge->evaluators_per_submission,
                'status' => $challenge->status->value,
                'status_label' => $challenge->status->label(),
                'can_edit_structure' => $challenge->status === ChallengeStatus::DRAFT,
                'criteria' => $challenge->criteria->map(static fn ($criterion): array => [
                    'name' => $criterion->name,
                    'key' => $criterion->key,
                    'min_score' => $criterion->min_score,
                    'max_score' => $criterion->max_score,
                    'sort_order' => $criterion->sort_order,
                ]),
                'evaluator_ids' => $challenge->evaluators->pluck('id')->all(),
            ],
            'evaluators' => $evaluators,
            'difficultyOptions' => array_map(
                static fn (ChallengeDifficulty $difficulty): array => [
                    'value' => $difficulty->value,
                    'label' => $difficulty->label(),
                ],
                ChallengeDifficulty::cases(),
            ),
            'submissionFormatOptions' => array_map(
                static fn (SubmissionFormat $format): array => [
                    'value' => $format->value,
                    'label' => $format->label(),
                ],
                SubmissionFormat::cases(),
            ),
        ]);
    }

    public function update(
        UpdateChallengeRequest $request,
        Challenge $challenge,
        UpdateChallengeAction $updateChallenge,
    ): RedirectResponse {
        $validated = $request->validated();

        $isDraft = $challenge->status === ChallengeStatus::DRAFT;
        $criteria = null;

        if ($isDraft && isset($validated['criteria'])) {
            $criteria = array_values(array_map(
                static fn (array $criterion, int $index): CriterionInput => new CriterionInput(
                    name: (string) $criterion['name'],
                    key: (string) $criterion['key'],
                    minScore: (float) $criterion['min_score'],
                    maxScore: (float) $criterion['max_score'],
                    sortOrder: isset($criterion['sort_order']) ? (int) $criterion['sort_order'] : $index + 1,
                ),
                $validated['criteria'],
                array_keys($validated['criteria']),
            ));
        }

        $evaluatorIds = array_values(array_map(
            static fn (mixed $id): int => (int) $id,
            $validated['evaluator_ids'] ?? [],
        ));

        $difficulty = $request->enum('difficulty', ChallengeDifficulty::class);
        $submissionFormat = $request->enum('submission_format', SubmissionFormat::class) ?? SubmissionFormat::BOTH;
        $submissionDeadline = ! empty($validated['submission_deadline'])
            ? Carbon::parse((string) $validated['submission_deadline'])
            : null;
        $removeBriefing = $request->boolean('remove_briefing');

        $previousBriefingPath = $challenge->briefing_path;
        $newBriefingPath = null;
        $newBriefingOriginalName = null;
        $newBriefingSize = null;

        if ($request->hasFile('briefing')) {
            $file = $request->file('briefing');
            $newBriefingPath = $file->store('challenges/briefings');
            $newBriefingOriginalName = $file->getClientOriginalName();
            $newBriefingSize = $file->getSize() ?: null;
        }

        try {
            $updated = $updateChallenge->execute(
                editor: $request->user(),
                challenge: $challenge,
                title: (string) $validated['title'],
                description: $validated['description'] ?? null,
                evaluatorsPerSubmission: (int) $validated['evaluators_per_submission'],
                evaluatorIds: $evaluatorIds,
                track: $validated['track'] ?? null,
                difficulty: $difficulty,
                allowedLanguages: $validated['allowed_languages'] ?? null,
                submissionFormat: $submissionFormat,
                submissionDeadline: $submissionDeadline,
                starterUrl: $validated['starter_url'] ?? null,
                formula: $isDraft ? (string) $validated['formula'] : null,
                criteria: $criteria,
                briefingPath: $newBriefingPath,
                briefingOriginalName: $newBriefingOriginalName,
                briefingSize: $newBriefingSize,
                removeBriefing: $removeBriefing,
            );
        } catch (InvalidFormulaException $exception) {
            if ($newBriefingPath !== null) {
                Storage::delete($newBriefingPath);
            }

            throw ValidationException::withMessages(['formula' => $exception->getMessage()]);
        } catch (InvalidAllocationException $exception) {
            if ($newBriefingPath !== null) {
                Storage::delete($newBriefingPath);
            }

            throw ValidationException::withMessages(['evaluators_per_submission' => $exception->getMessage()]);
        } catch (ChallengeException $exception) {
            if ($newBriefingPath !== null) {
                Storage::delete($newBriefingPath);
            }

            throw ValidationException::withMessages(['criteria' => $exception->getMessage()]);
        }

        if ($previousBriefingPath !== null && ($newBriefingPath !== null || $removeBriefing)) {
            Storage::delete($previousBriefingPath);
        }

        return to_route('challenges.show', $updated);
    }

    public function downloadBriefing(Challenge $challenge): StreamedResponse
    {
        Gate::authorize('view', $challenge);

        $path = (string) $challenge->briefing_path;

        if (! $challenge->hasBriefing() || ! Storage::exists($path)) {
            abort(404, 'Documento de especificação não encontrado');
        }

        $safeName = preg_replace(
            '/[^\w.\- ]+/u',
            '_',
            $challenge->briefing_original_name ?? basename($path),
        ) ?: 'briefing';

        return Storage::download($path, $safeName, [
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }
}
