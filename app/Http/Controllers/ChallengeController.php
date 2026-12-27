<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Actions\Challenges\CreateChallengeAction;
use App\Actions\Challenges\DeleteChallengeAction;
use App\Actions\Challenges\UpdateChallengeAction;
use App\Domain\Evaluation\Data\CriterionInput;
use App\Domain\Evaluation\Exceptions\ChallengeException;
use App\Domain\Evaluation\Exceptions\InvalidAllocationException;
use App\Domain\Evaluation\Exceptions\InvalidFormulaException;
use App\Domain\Evaluation\Exceptions\InvitationException;
use App\Enums\AssignmentStatus;
use App\Enums\ChallengeDifficulty;
use App\Enums\ChallengeStatus;
use App\Enums\HomologationStatus;
use App\Enums\InvitationStatus;
use App\Enums\SubmissionFormat;
use App\Enums\UserRole;
use App\Http\Requests\Challenges\DeleteChallengeRequest;
use App\Http\Requests\Challenges\StoreChallengeRequest;
use App\Http\Requests\Challenges\UpdateChallengeRequest;
use App\Models\Challenge;
use App\Models\ChallengeAmendment;
use App\Models\EvaluationAssignment;
use App\Models\EvaluatorInvitation;
use App\Models\Submission;
use App\Models\SubmissionHomologationEvent;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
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
            ->withCount(['criteria', 'submissions', 'evaluators', 'enrolledCandidates'])
            ->latest('id');

        if ($user->isEvaluator()) {
            $query->whereHas('evaluators', static fn ($q) => $q->whereKey($user->id));
        } elseif ($user->isCandidate()) {
            $query->where('status', '!=', ChallengeStatus::DRAFT->value);
        }

        $challengesModels = $query->get();

        $candidateSubmissionsByChallenge = $user->isCandidate()
            ? Submission::query()
                ->where('candidate_id', $user->id)
                ->whereIn('challenge_id', $challengesModels->pluck('id'))
                ->get()
                ->keyBy('challenge_id')
            : collect();

        $enrolledChallengeIds = $user->isCandidate()
            ? $user->enrolledChallenges()
                ->whereIn('challenges.id', $challengesModels->pluck('id'))
                ->pluck('challenges.id')
                ->flip()
            : collect();

        $challenges = $challengesModels->map(static function (Challenge $challenge) use ($candidateSubmissionsByChallenge, $enrolledChallengeIds): array {
            /** @var ?Submission $mySubmission */
            $mySubmission = $candidateSubmissionsByChallenge->get($challenge->id);

            return [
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
                'invitation_deadline' => $challenge->invitation_deadline?->toIso8601String(),
                'has_briefing' => $challenge->hasBriefing(),
                'blind_review' => $challenge->blind_review,
                'passing_score' => $challenge->passing_score,
                'status' => $challenge->status->value,
                'status_label' => $challenge->status->label(),
                'closed_at' => $challenge->closed_at?->toIso8601String(),
                'evaluators_per_submission' => $challenge->evaluators_per_submission,
                'criteria_count' => $challenge->criteria_count,
                'submissions_count' => $challenge->submissions_count,
                'evaluators_count' => $challenge->evaluators_count,
                'enrolled_candidates_count' => $challenge->enrolled_candidates_count,
                'is_enrolled' => $enrolledChallengeIds->has($challenge->id),
                'created_at' => $challenge->created_at?->toIso8601String(),
                'my_homologation_status' => $mySubmission?->homologation_status->value,
                'my_homologation_status_label' => $mySubmission?->homologation_status->label(),
                'my_appeal_status' => $mySubmission?->appealStatus()->value,
                'my_appeal_status_label' => $mySubmission?->appealStatus()->label(),
            ];
        });

        $pendingInvitations = [];

        if ($user->isEvaluator()) {
            $pendingInvitations = EvaluatorInvitation::query()
                ->with(['challenge:id,title,slug,description,track,status', 'inviter:id,name'])
                ->whereRaw('LOWER(email) = ?', [Str::lower($user->email)])
                ->where('status', InvitationStatus::PENDING->value)
                ->where('expires_at', '>', now())
                ->whereHas('challenge', static fn ($q) => $q->where('status', '!=', ChallengeStatus::CLOSED->value))
                ->latest('id')
                ->get()
                ->map(static fn (EvaluatorInvitation $invitation): array => [
                    'id' => $invitation->id,
                    'expires_at' => $invitation->expires_at->toIso8601String(),
                    'inviter_name' => $invitation->inviter->name,
                    'challenge' => [
                        'id' => $invitation->challenge->id,
                        'title' => $invitation->challenge->title,
                        'slug' => $invitation->challenge->slug,
                        'description' => $invitation->challenge->description,
                        'track' => $invitation->challenge->track,
                        'status' => $invitation->challenge->status->value,
                        'status_label' => $invitation->challenge->status->label(),
                    ],
                ])
                ->values()
                ->all();
        }

        return Inertia::render('challenges/index', [
            'challenges' => $challenges,
            'pendingInvitations' => $pendingInvitations,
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

        /** @var list<array{name: ?string, email: string}> $externalInvitations */
        $externalInvitations = array_values(array_map(
            static fn (array $item): array => [
                'name' => isset($item['name']) && trim((string) $item['name']) !== '' ? trim((string) $item['name']) : null,
                'email' => (string) $item['email'],
            ],
            $validated['external_invitations'] ?? [],
        ));

        $difficulty = $request->enum('difficulty', ChallengeDifficulty::class);
        $submissionFormat = $request->enum('submission_format', SubmissionFormat::class) ?? SubmissionFormat::BOTH;
        $submissionDeadline = ! empty($validated['submission_deadline'])
            ? Carbon::parse((string) $validated['submission_deadline'])
            : null;
        $invitationDeadline = ! empty($validated['invitation_deadline'])
            ? Carbon::parse((string) $validated['invitation_deadline'])
            : null;

        $passingScore = isset($validated['passing_score']) && $validated['passing_score'] !== ''
            ? (float) $validated['passing_score']
            : null;
        $blindReview = $request->boolean('blind_review');
        $divergenceThreshold = isset($validated['divergence_threshold']) && $validated['divergence_threshold'] !== ''
            ? (float) $validated['divergence_threshold']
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
                evaluatorIds: $evaluatorIds,
                externalInvitations: $externalInvitations,
                track: $validated['track'] ?? null,
                difficulty: $difficulty,
                allowedLanguages: $validated['allowed_languages'] ?? null,
                submissionFormat: $submissionFormat,
                submissionDeadline: $submissionDeadline,
                invitationDeadline: $invitationDeadline,
                starterUrl: $validated['starter_url'] ?? null,
                briefingPath: $briefingPath,
                briefingOriginalName: $briefingOriginalName,
                briefingSize: $briefingSize,
                passingScore: $passingScore,
                blindReview: $blindReview,
                divergenceThreshold: $divergenceThreshold,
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
        } catch (InvitationException $exception) {
            if ($briefingPath !== null) {
                Storage::delete($briefingPath);
            }

            throw ValidationException::withMessages(['external_invitations' => $exception->getMessage()]);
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
        $challenge->load(['criteria', 'creator:id,name', 'amendments.author:id,name']);
        $challenge->loadCount(['submissions', 'evaluators', 'assignments', 'enrolledCandidates']);

        $mySubmission = $user->isCandidate()
            ? $challenge->submissions()
                ->with(['homologationEvents.actor:id,name', 'appealResolver:id,name'])
                ->where('candidate_id', $user->id)
                ->first()
            : null;

        $mySubmission?->setRelation('challenge', $challenge);

        $enrolledCandidate = $user->isCandidate()
            ? $challenge->enrolledCandidates()->whereKey($user->id)->first()
            : null;

        $myEnrollment = $enrolledCandidate !== null ? [
            'enrolled_at' => $enrolledCandidate->pivot->enrolled_at !== null
                ? Carbon::parse((string) $enrolledCandidate->pivot->enrolled_at)->toIso8601String()
                : null,
        ] : null;

        $submissionFormat = $challenge->submission_format ?? SubmissionFormat::BOTH;
        $pendingInvitationsCount = $user->isAdmin() ? $challenge->activePendingInvitationsCount() : 0;

        $availableEvaluators = [];
        $adminSubmissions = [];
        $homologationCounts = [
            'total' => 0,
            'pending' => 0,
            'approved' => 0,
            'rejected' => 0,
            'pending_appeals' => 0,
        ];

        if ($user->isAdmin()) {
            $confirmedIds = $challenge->evaluators()->pluck('users.id')->all();
            $pendingEmails = $challenge->invitations()
                ->where('status', InvitationStatus::PENDING->value)
                ->where('expires_at', '>', now())
                ->pluck('email')
                ->all();

            $pendingEmailSet = array_fill_keys(
                array_map(static fn (string $email): string => Str::lower($email), $pendingEmails),
                true,
            );

            $availableEvaluators = User::query()
                ->where('role', UserRole::EVALUATOR->value)
                ->when($confirmedIds !== [], static fn ($q) => $q->whereNotIn('id', $confirmedIds))
                ->orderBy('name')
                ->get(['id', 'name', 'email'])
                ->reject(static fn (User $evaluator): bool => isset($pendingEmailSet[Str::lower($evaluator->email)]))
                ->values()
                ->all();

            $submissionsCollection = $challenge->submissions()
                ->with([
                    'candidate:id,name,email',
                    'homologator:id,name',
                    'assignments.evaluator:id,name,email',
                ])
                ->withCount([
                    'assignments',
                    'assignments as completed_assignments_count' => static fn ($q) => $q->where(
                        'status',
                        AssignmentStatus::COMPLETED->value,
                    ),
                ])
                ->oldest('submitted_at')
                ->get();

            $homologationCounts = [
                'total' => $submissionsCollection->count(),
                'pending' => $submissionsCollection->where('homologation_status', HomologationStatus::PENDING)->count(),
                'approved' => $submissionsCollection->where('homologation_status', HomologationStatus::APPROVED)->count(),
                'rejected' => $submissionsCollection->where('homologation_status', HomologationStatus::REJECTED)->count(),
                'pending_appeals' => $submissionsCollection->filter(static fn (Submission $s): bool => $s->hasPendingAppeal())->count(),
            ];

            $adminSubmissions = $submissionsCollection
                ->map(static fn (Submission $submission): array => [
                    'id' => $submission->id,
                    'title' => $submission->title,
                    'candidate_name' => $submission->candidate->name,
                    'candidate_email' => $submission->candidate->email,
                    'repository_url' => $submission->repository_url,
                    'has_archive' => $submission->hasArchive(),
                    'submitted_at' => $submission->submitted_at->toIso8601String(),
                    'homologation_status' => $submission->homologation_status->value,
                    'homologation_status_label' => $submission->homologation_status->label(),
                    'homologation_notes' => $submission->homologation_notes,
                    'homologated_at' => $submission->homologated_at?->toIso8601String(),
                    'homologator_name' => $submission->homologator?->name,
                    'appeal_status' => $submission->appealStatus()->value,
                    'appeal_status_label' => $submission->appealStatus()->label(),
                    'appeal_allowed' => $submission->homologation_appeal_allowed,
                    'allow_resubmission' => $submission->homologation_allow_resubmission,
                    'appeal_deadline' => $submission->homologation_appeal_deadline?->toIso8601String(),
                    'appeal_window_expired' => $submission->isAppealWindowExpired(),
                    'is_definitively_rejected' => $submission->isDefinitivelyRejected(),
                    'appeal_reason' => $submission->homologation_appeal_reason,
                    'appealed_at' => $submission->homologation_appealed_at?->toIso8601String(),
                    'appeal_decision_notes' => $submission->homologation_appeal_decision_notes,
                    'appeal_resolved_at' => $submission->homologation_appeal_resolved_at?->toIso8601String(),
                    'appeal_resolver_name' => $submission->appealResolver?->name,
                    'homologation_events' => $submission->homologationEvents
                        ->map(static fn (SubmissionHomologationEvent $event): array => [
                            'id' => $event->id,
                            'action' => $event->action->value,
                            'action_label' => $event->action->label(),
                            'actor_name' => $event->actor?->name,
                            'notes' => $event->notes,
                            'metadata' => $event->metadata,
                            'created_at' => $event->created_at?->toIso8601String(),
                        ])
                        ->values()
                        ->all(),
                    'assignments_count' => $submission->assignments_count,
                    'has_completed_evaluations' => $submission->completed_assignments_count > 0,
                    'assignments' => $submission->assignments
                        ->sortBy('id')
                        ->values()
                        ->map(static fn (EvaluationAssignment $assignment): array => [
                            'id' => $assignment->id,
                            'evaluator_id' => $assignment->evaluator_id,
                            'evaluator_name' => $assignment->evaluator->name,
                            'evaluator_email' => $assignment->evaluator->email,
                            'status' => $assignment->status->value,
                            'status_label' => $assignment->status->label(),
                            'computed_score' => $assignment->computed_score,
                        ])
                        ->all(),
                ])
                ->values()
                ->all();
        }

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
                'invitation_deadline' => $challenge->invitation_deadline?->toIso8601String(),
                'is_past_invitation_deadline' => $challenge->isPastInvitationDeadline(),
                'pending_invitations_count' => $pendingInvitationsCount,
                'starter_url' => $challenge->starter_url,
                'briefing' => $challenge->hasBriefing() ? [
                    'name' => $challenge->briefing_original_name ?? basename((string) $challenge->briefing_path),
                    'size' => $challenge->briefing_size,
                    'download_url' => route('challenges.briefing', $challenge),
                ] : null,
                'formula' => $challenge->formula,
                'passing_score' => $challenge->passing_score,
                'blind_review' => $challenge->blind_review,
                'divergence_threshold' => $challenge->divergence_threshold,
                'status' => $challenge->status->value,
                'status_label' => $challenge->status->label(),
                'closed_at' => $challenge->closed_at?->toIso8601String(),
                'closure_reason' => $challenge->closure_reason,
                'closure_document' => $challenge->hasClosureDocument() ? [
                    'name' => $challenge->closure_document_original_name ?? basename((string) $challenge->closure_document_path),
                    'size' => $challenge->closure_document_size,
                    'download_url' => route('challenges.closure-document', $challenge),
                ] : null,
                'deletable_after' => $challenge->deletableAfter()?->toIso8601String(),
                'can_delete_now' => $challenge->canBeDeletedNow(),
                'delete_cooldown_days' => max(0, (int) config('scorebench.closed_challenge_delete_after_days', 30)),
                'evaluators_per_submission' => $challenge->evaluators_per_submission,
                'submissions_count' => $challenge->submissions_count,
                'evaluators_count' => $challenge->evaluators_count,
                'assignments_count' => $challenge->assignments_count,
                'enrolled_candidates_count' => $challenge->enrolled_candidates_count,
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
            'availableEvaluators' => $availableEvaluators,
            'submissions' => $adminSubmissions,
            'homologationCounts' => $homologationCounts,
            'myEnrollment' => $myEnrollment,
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
                'homologation_status' => $mySubmission->homologation_status->value,
                'homologation_status_label' => $mySubmission->homologation_status->label(),
                'homologation_notes' => $mySubmission->homologation_notes,
                'homologated_at' => $mySubmission->homologated_at?->toIso8601String(),
                'appeal_status' => $mySubmission->appealStatus()->value,
                'appeal_status_label' => $mySubmission->appealStatus()->label(),
                'appeal_allowed' => $mySubmission->homologation_appeal_allowed,
                'allow_resubmission' => $mySubmission->homologation_allow_resubmission,
                'appeal_deadline' => $mySubmission->homologation_appeal_deadline?->toIso8601String(),
                'appeal_window_expired' => $mySubmission->isAppealWindowExpired(),
                'can_submit_appeal' => $mySubmission->canSubmitAppeal(),
                'is_definitively_rejected' => $mySubmission->isDefinitivelyRejected(),
                'appeal_reason' => $mySubmission->homologation_appeal_reason,
                'appealed_at' => $mySubmission->homologation_appealed_at?->toIso8601String(),
                'appeal_decision_notes' => $mySubmission->homologation_appeal_decision_notes,
                'appeal_resolved_at' => $mySubmission->homologation_appeal_resolved_at?->toIso8601String(),
                'homologation_events' => $mySubmission->homologationEvents
                    ->map(static fn (SubmissionHomologationEvent $event): array => [
                        'id' => $event->id,
                        'action' => $event->action->value,
                        'action_label' => $event->action->label(),
                        'actor_name' => $event->actor?->name,
                        'notes' => $event->notes,
                        'metadata' => $event->metadata,
                        'created_at' => $event->created_at?->toIso8601String(),
                    ])
                    ->values()
                    ->all(),
            ] : null,
            'permissions' => [
                'canUpdate' => $user->can('update', $challenge),
                'canClone' => $user->can('create', Challenge::class),
                'canAllocate' => $user->can('allocate', $challenge),
                'canSubmit' => $user->can('create', [Submission::class, $challenge]),
                'canEnroll' => $user->can('enroll', $challenge) && $myEnrollment === null,
                'canCancelEnrollment' => $user->isCandidate()
                    && $challenge->status === ChallengeStatus::OPEN
                    && $myEnrollment !== null
                    && $mySubmission === null,
                'canViewRanking' => $user->can('viewRanking', $challenge),
                'canDelete' => $user->can('delete', $challenge),
            ],
            'appeal_window_hours' => max(1, (int) config('scorebench.homologation_appeal_window_hours', 48)),
            'amendments' => $challenge->amendments
                ->map(static fn (ChallengeAmendment $amendment): array => [
                    'id' => $amendment->id,
                    'number' => $amendment->number,
                    'reason' => $amendment->reason,
                    'changes' => $amendment->changes ?? [],
                    'author_name' => $amendment->author?->name,
                    'created_at' => $amendment->created_at?->toIso8601String(),
                ])
                ->values()
                ->all(),
        ]);
    }

    public function edit(Challenge $challenge): Response|RedirectResponse
    {
        Gate::authorize('update', $challenge);

        if ($challenge->status === ChallengeStatus::CLOSED) {
            return to_route('challenges.show', $challenge)
                ->withErrors(['status' => 'Desafios encerrados não podem mais ser editados']);
        }

        $challenge->load('criteria');
        $challenge->loadCount('evaluators');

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
                'submission_deadline' => $challenge->submission_deadline?->toIso8601String(),
                'invitation_deadline' => $challenge->invitation_deadline?->toIso8601String(),
                'starter_url' => $challenge->starter_url,
                'briefing' => $challenge->hasBriefing() ? [
                    'name' => $challenge->briefing_original_name ?? basename((string) $challenge->briefing_path),
                    'size' => $challenge->briefing_size,
                    'download_url' => route('challenges.briefing', $challenge),
                ] : null,
                'formula' => $challenge->formula,
                'passing_score' => $challenge->passing_score,
                'blind_review' => $challenge->blind_review,
                'divergence_threshold' => $challenge->divergence_threshold,
                'evaluators_per_submission' => $challenge->evaluators_per_submission,
                'confirmed_evaluators_count' => $challenge->evaluators_count,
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

        $difficulty = $request->enum('difficulty', ChallengeDifficulty::class);
        $submissionFormat = $request->enum('submission_format', SubmissionFormat::class) ?? SubmissionFormat::BOTH;
        $submissionDeadline = ! empty($validated['submission_deadline'])
            ? Carbon::parse((string) $validated['submission_deadline'])
            : null;
        $invitationDeadline = ! empty($validated['invitation_deadline'])
            ? Carbon::parse((string) $validated['invitation_deadline'])
            : null;
        $removeBriefing = $request->boolean('remove_briefing');

        $updatePassingScore = $isDraft && $request->has('passing_score');
        $passingScore = $updatePassingScore && $validated['passing_score'] !== null && $validated['passing_score'] !== ''
            ? (float) $validated['passing_score']
            : null;

        $blindReview = $isDraft && $request->has('blind_review')
            ? $request->boolean('blind_review')
            : null;

        $updateDivergenceThreshold = $request->has('divergence_threshold');
        $divergenceThreshold = $updateDivergenceThreshold && $validated['divergence_threshold'] !== null && $validated['divergence_threshold'] !== ''
            ? (float) $validated['divergence_threshold']
            : null;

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
                track: $validated['track'] ?? null,
                difficulty: $difficulty,
                allowedLanguages: $validated['allowed_languages'] ?? null,
                submissionFormat: $submissionFormat,
                submissionDeadline: $submissionDeadline,
                invitationDeadline: $invitationDeadline,
                starterUrl: $validated['starter_url'] ?? null,
                formula: $isDraft ? (string) $validated['formula'] : null,
                criteria: $criteria,
                briefingPath: $newBriefingPath,
                briefingOriginalName: $newBriefingOriginalName,
                briefingSize: $newBriefingSize,
                removeBriefing: $removeBriefing,
                passingScore: $passingScore,
                blindReview: $blindReview,
                divergenceThreshold: $divergenceThreshold,
                updatePassingScore: $updatePassingScore,
                updateDivergenceThreshold: $updateDivergenceThreshold,
                amendmentReason: isset($validated['amendment_reason']) ? (string) $validated['amendment_reason'] : null,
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

            $errorKey = $isDraft ? 'criteria' : 'amendment_reason';

            throw ValidationException::withMessages([$errorKey => $exception->getMessage()]);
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

    public function destroy(
        DeleteChallengeRequest $request,
        Challenge $challenge,
        DeleteChallengeAction $deleteChallenge,
    ): RedirectResponse {
        $validated = $request->validated();

        try {
            $deleteChallenge->execute(
                challenge: $challenge,
                confirmationSlug: isset($validated['confirmation_slug']) ? (string) $validated['confirmation_slug'] : null,
            );
        } catch (ChallengeException $exception) {
            throw ValidationException::withMessages(['delete' => $exception->getMessage()]);
        }

        return to_route('challenges.index');
    }

    public function downloadClosureDocument(Challenge $challenge): StreamedResponse
    {
        Gate::authorize('view', $challenge);

        $path = (string) $challenge->closure_document_path;

        if (! $challenge->hasClosureDocument() || ! Storage::exists($path)) {
            abort(404, 'Documento de encerramento não encontrado');
        }

        $safeName = preg_replace(
            '/[^\w.\- ]+/u',
            '_',
            $challenge->closure_document_original_name ?? basename($path),
        ) ?: 'encerramento.pdf';

        return Storage::download($path, $safeName, [
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }
}
