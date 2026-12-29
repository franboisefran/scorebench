<?php

declare(strict_types=1);

namespace App\Queries\Challenges;

use App\Enums\AssignmentStatus;
use App\Enums\ChallengeStatus;
use App\Enums\HomologationStatus;
use App\Enums\InvitationStatus;
use App\Enums\SubmissionFormat;
use App\Enums\UserRole;
use App\Models\Challenge;
use App\Models\ChallengeAmendment;
use App\Models\EvaluationAssignment;
use App\Models\EvaluatorInvitation;
use App\Models\Submission;
use App\Models\SubmissionHomologationEvent;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;

class ChallengeShowQuery
{
    /**
     * @return array<string, mixed>
     */
    public function forUser(Challenge $challenge, User $user): array
    {
        $challenge->load(['criteria', 'creator:id,name', 'amendments.author:id,name']);
        $challenge->loadCount(['submissions', 'evaluators', 'assignments', 'enrolledCandidates']);

        $mySubmission = $user->isCandidate()
            ? $challenge->submissions()
                ->with(['homologationEvents.actor:id,name', 'appealResolver:id,name'])
                ->where('candidate_id', $user->id)
                ->first()
            : null;

        $mySubmission?->setRelation('challenge', $challenge);

        $myEnrollment = $this->buildCandidateEnrollment($challenge, $user);

        $evaluators = $user->isAdmin()
            ? $challenge->evaluators()->orderBy('name')->get(['users.id', 'users.name', 'users.email'])
            : collect();

        $invitations = $user->isAdmin()
            ? $challenge->invitations()->get()
            : collect();

        $adminData = $user->isAdmin()
            ? $this->buildAdminData($challenge, $evaluators, $invitations)
            : [
                'availableEvaluators' => [],
                'submissions' => [],
                'homologationCounts' => [
                    'total' => 0,
                    'pending' => 0,
                    'approved' => 0,
                    'rejected' => 0,
                    'pending_appeals' => 0,
                ],
            ];

        return [
            'challenge' => $this->buildChallengePayload($challenge, $user, $evaluators, $invitations),
            'availableEvaluators' => $adminData['availableEvaluators'],
            'submissions' => $adminData['submissions'],
            'homologationCounts' => $adminData['homologationCounts'],
            'myEnrollment' => $myEnrollment,
            'mySubmission' => $mySubmission ? $this->buildCandidateSubmission($mySubmission) : null,
            'permissions' => $this->buildPermissions($challenge, $user, $myEnrollment, $mySubmission),
            'appeal_window_hours' => max(1, (int) config('scorebench.homologation_appeal_window_hours', 48)),
            'amendments' => $this->mapAmendments($challenge->amendments),
        ];
    }

    /**
     * @param  Collection<int, User>  $evaluators
     * @param  Collection<int, EvaluatorInvitation>  $invitations
     * @return array<string, mixed>
     */
    private function buildChallengePayload(
        Challenge $challenge,
        User $user,
        Collection $evaluators,
        Collection $invitations,
    ): array {
        $submissionFormat = $challenge->submission_format ?? SubmissionFormat::BOTH;

        return [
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
            'pending_invitations_count' => $user->isAdmin() ? $challenge->activePendingInvitationsCount() : 0,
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
            'criteria' => $challenge->criteria
                ->map(static fn ($criterion): array => [
                    'id' => $criterion->id,
                    'name' => $criterion->name,
                    'key' => $criterion->key,
                    'min_score' => $criterion->min_score,
                    'max_score' => $criterion->max_score,
                    'sort_order' => $criterion->sort_order,
                ])
                ->values()
                ->all(),
            'evaluators' => $user->isAdmin() ? $evaluators->values()->all() : [],
            'invitations' => $user->isAdmin() ? $this->mapInvitations($invitations) : [],
        ];
    }

    /**
     * @param  Collection<int, User>  $evaluators
     * @param  Collection<int, EvaluatorInvitation>  $invitations
     * @return array{
     *     availableEvaluators: array<int, User>,
     *     submissions: array<int, array<string, mixed>>,
     *     homologationCounts: array{total: int, pending: int, approved: int, rejected: int, pending_appeals: int},
     * }
     */
    private function buildAdminData(
        Challenge $challenge,
        Collection $evaluators,
        Collection $invitations,
    ): array {
        $confirmedIds = $evaluators->pluck('id')->all();
        $pendingEmails = $invitations
            ->filter(static fn (EvaluatorInvitation $invitation): bool => $invitation->status === InvitationStatus::PENDING && $invitation->expires_at->gt(now()))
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
                'appealResolver:id,name',
                'homologationEvents.actor:id,name',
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

        $submissionsCollection->each(static fn (Submission $submission) => $submission->setRelation('challenge', $challenge));

        $homologationCounts = [
            'total' => $submissionsCollection->count(),
            'pending' => $submissionsCollection->where('homologation_status', HomologationStatus::PENDING)->count(),
            'approved' => $submissionsCollection->where('homologation_status', HomologationStatus::APPROVED)->count(),
            'rejected' => $submissionsCollection->where('homologation_status', HomologationStatus::REJECTED)->count(),
            'pending_appeals' => $submissionsCollection->filter(static fn (Submission $s): bool => $s->hasPendingAppeal())->count(),
        ];

        $submissions = $submissionsCollection
            ->map(fn (Submission $submission): array => [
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
                'homologation_events' => $this->mapHomologationEvents($submission->homologationEvents),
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

        return [
            'availableEvaluators' => $availableEvaluators,
            'submissions' => $submissions,
            'homologationCounts' => $homologationCounts,
        ];
    }

    /**
     * @return ?array{enrolled_at: ?string}
     */
    private function buildCandidateEnrollment(Challenge $challenge, User $user): ?array
    {
        if (! $user->isCandidate()) {
            return null;
        }

        $enrolledCandidate = $challenge->enrolledCandidates()->whereKey($user->id)->first();

        if ($enrolledCandidate === null) {
            return null;
        }

        return [
            'enrolled_at' => $enrolledCandidate->pivot->enrolled_at !== null
                ? Carbon::parse((string) $enrolledCandidate->pivot->enrolled_at)->toIso8601String()
                : null,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function buildCandidateSubmission(Submission $submission): array
    {
        return [
            'id' => $submission->id,
            'title' => $submission->title,
            'repository_url' => $submission->repository_url,
            'tech_stack' => $submission->tech_stack,
            'demo_url' => $submission->demo_url,
            'archive' => $submission->hasArchive() ? [
                'name' => $submission->archive_original_name ?? basename((string) $submission->archive_path),
                'size' => $submission->archive_size,
                'download_url' => route('submissions.archive', $submission),
            ] : null,
            'notes' => $submission->notes,
            'submitted_at' => $submission->submitted_at->toIso8601String(),
            'homologation_status' => $submission->homologation_status->value,
            'homologation_status_label' => $submission->homologation_status->label(),
            'homologation_notes' => $submission->homologation_notes,
            'homologated_at' => $submission->homologated_at?->toIso8601String(),
            'appeal_status' => $submission->appealStatus()->value,
            'appeal_status_label' => $submission->appealStatus()->label(),
            'appeal_allowed' => $submission->homologation_appeal_allowed,
            'allow_resubmission' => $submission->homologation_allow_resubmission,
            'appeal_deadline' => $submission->homologation_appeal_deadline?->toIso8601String(),
            'appeal_window_expired' => $submission->isAppealWindowExpired(),
            'can_submit_appeal' => $submission->canSubmitAppeal(),
            'is_definitively_rejected' => $submission->isDefinitivelyRejected(),
            'appeal_reason' => $submission->homologation_appeal_reason,
            'appealed_at' => $submission->homologation_appealed_at?->toIso8601String(),
            'appeal_decision_notes' => $submission->homologation_appeal_decision_notes,
            'appeal_resolved_at' => $submission->homologation_appeal_resolved_at?->toIso8601String(),
            'homologation_events' => $this->mapHomologationEvents($submission->homologationEvents),
        ];
    }

    /**
     * @param  ?array{enrolled_at: ?string}  $myEnrollment
     * @return array<string, bool>
     */
    private function buildPermissions(
        Challenge $challenge,
        User $user,
        ?array $myEnrollment,
        ?Submission $mySubmission,
    ): array {
        return [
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
            'canViewAudit' => $user->can('viewAudit', $challenge),
            'canDelete' => $user->can('delete', $challenge),
        ];
    }

    /**
     * @param  Collection<int, EvaluatorInvitation>  $invitations
     * @return array<int, array<string, mixed>>
     */
    private function mapInvitations(Collection $invitations): array
    {
        return $invitations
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
            ->all();
    }

    /**
     * @param  Collection<int, SubmissionHomologationEvent>  $events
     * @return array<int, array<string, mixed>>
     */
    private function mapHomologationEvents(Collection $events): array
    {
        return $events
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
            ->all();
    }

    /**
     * @param  Collection<int, ChallengeAmendment>  $amendments
     * @return array<int, array<string, mixed>>
     */
    private function mapAmendments(Collection $amendments): array
    {
        return $amendments
            ->map(static fn (ChallengeAmendment $amendment): array => [
                'id' => $amendment->id,
                'number' => $amendment->number,
                'reason' => $amendment->reason,
                'changes' => $amendment->changes ?? [],
                'author_name' => $amendment->author?->name,
                'created_at' => $amendment->created_at?->toIso8601String(),
            ])
            ->values()
            ->all();
    }
}
