<?php

declare(strict_types=1);

namespace App\Actions\Evaluation;

use App\Domain\Evaluation\Exceptions\EvaluationWorkflowException;
use App\Enums\AssignmentStatus;
use App\Enums\ChallengeAuditEvent;
use App\Enums\ChallengeStatus;
use App\Enums\HomologationAppealStatus;
use App\Enums\HomologationEventAction;
use App\Enums\HomologationRejectionMode;
use App\Enums\HomologationStatus;
use App\Models\Challenge;
use App\Models\Submission;
use App\Models\SubmissionHomologationEvent;
use App\Models\User;
use App\Notifications\SubmissionHomologationUpdated;
use App\Support\ChallengeAuditLogger;
use Illuminate\Support\Facades\DB;

final readonly class HomologateSubmissionAction
{
    public function __construct(
        private ChallengeAuditLogger $auditLogger = new ChallengeAuditLogger,
    ) {}

    public function execute(
        User $admin,
        Submission $submission,
        HomologationStatus $status,
        ?string $notes = null,
        HomologationRejectionMode $rejectionMode = HomologationRejectionMode::WITH_APPEAL,
        bool $isReversion = false,
    ): Submission {
        $submission->loadMissing('challenge');
        $challenge = $submission->challenge;

        if (! in_array($challenge->status, [ChallengeStatus::OPEN, ChallengeStatus::EVALUATING], true)) {
            throw EvaluationWorkflowException::challengeNotAcceptingHomologation($challenge->status);
        }

        $hasCompletedEvaluations = $submission->assignments()
            ->where('status', AssignmentStatus::COMPLETED->value)
            ->exists();

        if ($hasCompletedEvaluations) {
            throw EvaluationWorkflowException::cannotHomologateEvaluatedSubmission();
        }

        if ($submission->hasPendingAppeal()) {
            throw EvaluationWorkflowException::pendingAppealBlocksDirectHomologation();
        }

        if ($submission->isDefinitivelyRejected()) {
            throw EvaluationWorkflowException::cannotRevertDefinitiveRejection();
        }

        if ($submission->homologation_status === HomologationStatus::APPROVED) {
            throw EvaluationWorkflowException::cannotModifyApprovedSubmission();
        }

        $cleanNotes = $notes !== null && trim($notes) !== '' ? trim($notes) : null;

        if ($status === HomologationStatus::REJECTED && $cleanNotes === null) {
            throw EvaluationWorkflowException::homologationRejectionRequiresNotes();
        }

        if ($isReversion && $cleanNotes === null) {
            throw EvaluationWorkflowException::reversionRequiresNotes();
        }

        $previousStatus = $submission->homologation_status;
        $wasAlreadyDecided = $previousStatus !== HomologationStatus::PENDING;
        $appealWindowHours = max(1, (int) config('scorebench.homologation_appeal_window_hours', 48));

        return DB::transaction(function () use (
            $admin,
            $challenge,
            $submission,
            $status,
            $cleanNotes,
            $rejectionMode,
            $isReversion,
            $wasAlreadyDecided,
            $previousStatus,
            $appealWindowHours,
        ): Submission {
            $attributes = [
                'homologation_status' => $status,
                'homologation_notes' => $cleanNotes,
                'homologated_at' => $status === HomologationStatus::PENDING ? null : now(),
                'homologated_by' => $status === HomologationStatus::PENDING ? null : $admin->id,
            ];

            $eventAction = null;
            $metadata = null;

            if ($status === HomologationStatus::APPROVED) {
                $attributes['homologation_appeal_allowed'] = false;
                $attributes['homologation_allow_resubmission'] = false;
                $attributes['homologation_appeal_deadline'] = null;

                $eventAction = ($isReversion || $wasAlreadyDecided)
                    ? HomologationEventAction::REVERTED_TO_APPROVED
                    : HomologationEventAction::APPROVED;

                if ($wasAlreadyDecided) {
                    $metadata = ['from_status' => $previousStatus->value];
                }
            } elseif ($status === HomologationStatus::REJECTED) {
                $appealAllowed = $rejectionMode !== HomologationRejectionMode::DEFINITIVE;
                $allowResubmission = $rejectionMode === HomologationRejectionMode::WITH_RESUBMISSION;
                $deadline = $appealAllowed ? now()->addHours($appealWindowHours) : null;

                $attributes['homologation_appeal_status'] = HomologationAppealStatus::NONE;
                $attributes['homologation_appeal_allowed'] = $appealAllowed;
                $attributes['homologation_allow_resubmission'] = $allowResubmission;
                $attributes['homologation_appeal_deadline'] = $deadline;
                $attributes['homologation_appeal_reason'] = null;
                $attributes['homologation_appealed_at'] = null;
                $attributes['homologation_appeal_decision_notes'] = null;
                $attributes['homologation_appeal_resolved_at'] = null;
                $attributes['homologation_appeal_resolved_by'] = null;

                $eventAction = ($isReversion || $wasAlreadyDecided)
                    ? HomologationEventAction::REVERTED_TO_REJECTED
                    : match ($rejectionMode) {
                        HomologationRejectionMode::WITH_APPEAL => HomologationEventAction::REJECTED_WITH_APPEAL,
                        HomologationRejectionMode::WITH_RESUBMISSION => HomologationEventAction::REJECTED_WITH_RESUBMISSION,
                        HomologationRejectionMode::DEFINITIVE => HomologationEventAction::REJECTED_DEFINITIVE,
                    };

                $metadata = [
                    'rejection_mode' => $rejectionMode->value,
                    'appeal_allowed' => $appealAllowed,
                    'allow_resubmission' => $allowResubmission,
                    'appeal_deadline' => $deadline?->toIso8601String(),
                    ...($wasAlreadyDecided ? ['from_status' => $previousStatus->value] : []),
                ];
            } else {
                $attributes['homologation_appeal_status'] = HomologationAppealStatus::NONE;
                $attributes['homologation_appeal_allowed'] = false;
                $attributes['homologation_allow_resubmission'] = false;
                $attributes['homologation_appeal_deadline'] = null;
            }

            $submission->update($attributes);

            if ($status === HomologationStatus::REJECTED) {
                $submission->assignments()
                    ->where('status', AssignmentStatus::PENDING->value)
                    ->delete();
            }

            if ($eventAction !== null) {
                SubmissionHomologationEvent::create([
                    'submission_id' => $submission->id,
                    'actor_id' => $admin->id,
                    'action' => $eventAction,
                    'notes' => $cleanNotes,
                    'metadata' => $metadata,
                ]);

                $auditEvent = match ($eventAction) {
                    HomologationEventAction::APPROVED => ChallengeAuditEvent::HOMOLOGATION_APPROVED,
                    HomologationEventAction::REJECTED_WITH_APPEAL,
                    HomologationEventAction::REJECTED_WITH_RESUBMISSION,
                    HomologationEventAction::REJECTED_DEFINITIVE => ChallengeAuditEvent::HOMOLOGATION_REJECTED,
                    HomologationEventAction::REVERTED_TO_APPROVED,
                    HomologationEventAction::REVERTED_TO_REJECTED => ChallengeAuditEvent::HOMOLOGATION_REVERTED,
                    default => ChallengeAuditEvent::HOMOLOGATION_APPROVED,
                };

                $actionLabel = match ($eventAction) {
                    HomologationEventAction::APPROVED => 'Submissão homologada',
                    HomologationEventAction::REJECTED_WITH_APPEAL => 'Indeferida com direito a recurso',
                    HomologationEventAction::REJECTED_WITH_RESUBMISSION => 'Indeferida com recurso e reenvio',
                    HomologationEventAction::REJECTED_DEFINITIVE => 'Indeferida em caráter definitivo',
                    HomologationEventAction::REVERTED_TO_APPROVED => 'Revertida para homologada',
                    HomologationEventAction::REVERTED_TO_REJECTED => 'Revertida para indeferida',
                    default => 'Homologação atualizada',
                };

                $this->auditLogger->log(
                    challenge: $challenge,
                    event: $auditEvent,
                    summary: "Submissão #{$submission->id} (\"{$submission->title}\"): {$actionLabel}.",
                    actor: $admin,
                    metadata: [
                        'submission_id' => $submission->id,
                        'action' => $actionLabel,
                        'notes' => $cleanNotes,
                    ],
                );
            }

            $fresh = $submission->fresh(['challenge', 'candidate', 'homologator', 'homologationEvents.actor']);

            if (in_array($status, [HomologationStatus::APPROVED, HomologationStatus::REJECTED], true)) {
                $fresh->candidate?->notify(new SubmissionHomologationUpdated($fresh));
            }

            return $fresh;
        });
    }

    public function approveAllPending(User $admin, Challenge $challenge): int
    {
        if (! in_array($challenge->status, [ChallengeStatus::OPEN, ChallengeStatus::EVALUATING], true)) {
            throw EvaluationWorkflowException::challengeNotAcceptingHomologation($challenge->status);
        }

        return DB::transaction(function () use ($admin, $challenge): int {
            $pendingSubmissions = $challenge->submissions()
                ->with('candidate')
                ->where('homologation_status', HomologationStatus::PENDING->value)
                ->get();

            if ($pendingSubmissions->isEmpty()) {
                return 0;
            }

            $now = now();

            foreach ($pendingSubmissions as $submission) {
                $submission->update([
                    'homologation_status' => HomologationStatus::APPROVED->value,
                    'homologated_at' => $now,
                    'homologated_by' => $admin->id,
                    'homologation_appeal_allowed' => false,
                    'homologation_allow_resubmission' => false,
                    'homologation_appeal_deadline' => null,
                ]);

                SubmissionHomologationEvent::create([
                    'submission_id' => $submission->id,
                    'actor_id' => $admin->id,
                    'action' => HomologationEventAction::APPROVED,
                    'notes' => 'Homologada em lote',
                ]);

                $submission->setRelation('challenge', $challenge);
                $submission->candidate?->notify(new SubmissionHomologationUpdated($submission));
            }

            $this->auditLogger->log(
                challenge: $challenge,
                event: ChallengeAuditEvent::HOMOLOGATION_BATCH_APPROVED,
                summary: "Homologação em lote concluída: {$pendingSubmissions->count()} submissão(ões) aprovada(s)",
                actor: $admin,
                metadata: [
                    'approved_count' => $pendingSubmissions->count(),
                ],
            );

            return $pendingSubmissions->count();
        });
    }
}
