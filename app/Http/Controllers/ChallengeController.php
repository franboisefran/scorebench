<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Actions\Challenges\CreateChallengeAction;
use App\Domain\Evaluation\Data\CriterionInput;
use App\Domain\Evaluation\Exceptions\ChallengeException;
use App\Domain\Evaluation\Exceptions\InvalidAllocationException;
use App\Domain\Evaluation\Exceptions\InvalidFormulaException;
use App\Enums\ChallengeStatus;
use App\Enums\UserRole;
use App\Http\Requests\Challenges\StoreChallengeRequest;
use App\Models\Challenge;
use App\Models\Submission;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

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
            );
        } catch (InvalidFormulaException $exception) {
            throw ValidationException::withMessages(['formula' => $exception->getMessage()]);
        } catch (InvalidAllocationException $exception) {
            throw ValidationException::withMessages(['evaluators_per_submission' => $exception->getMessage()]);
        } catch (ChallengeException $exception) {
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
                ->first(['id', 'title', 'repository_url', 'notes', 'submitted_at'])
            : null;

        return Inertia::render('challenges/show', [
            'challenge' => [
                'id' => $challenge->id,
                'title' => $challenge->title,
                'slug' => $challenge->slug,
                'description' => $challenge->description,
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
            ],
            'mySubmission' => $mySubmission ? [
                'id' => $mySubmission->id,
                'title' => $mySubmission->title,
                'repository_url' => $mySubmission->repository_url,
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
}
