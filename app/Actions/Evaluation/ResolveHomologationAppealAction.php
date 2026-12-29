<?php

declare(strict_types=1);

namespace App\Actions\Evaluation;

use App\Domain\Evaluation\Exceptions\EvaluationWorkflowException;
use App\Enums\AssignmentStatus;
use App\Enums\ChallengeAuditEvent;
use App\Enums\ChallengeStatus;
use App\Enums\HomologationAppealStatus;
use App\Enums\HomologationEventAction;
use App\Enums\HomologationStatus;
use App\Models\Submission;
use App\Models\SubmissionHomologationEvent;
use App\Models\User;
use App\Notifications\HomologationAppealResolved;
use App\Support\ChallengeAuditLogger;
use Illuminate\Support\Facades\DB;

final readonly class ResolveHomologationAppealAction
{
    public function __construct(
        private ChallengeAuditLogger $auditLogger = new ChallengeAuditLogger,
    ) {}

    public function execute(
        User $admin,
        Submission $submission,
        bool $grant,
        ?string $notes = null,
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

        if (! $submission->hasPendingAppeal()) {
            throw EvaluationWorkflowException::noPendingAppealToResolve();
        }

        $cleanNotes = $notes !== null && trim($notes) !== '' ? trim($notes) : null;

        if (! $grant && $cleanNotes === null) {
            throw EvaluationWorkflowException::appealDenialRequiresNotes();
        }

        return DB::transaction(function () use ($admin, $challenge, $submission, $grant, $cleanNotes): Submission {
            $now = now();

            if ($grant) {
                $submission->update([
                    'homologation_status' => HomologationStatus::APPROVED,
                    'homologation_notes' => $cleanNotes,
                    'homologated_at' => $now,
                    'homologated_by' => $admin->id,
                    'homologation_appeal_status' => HomologationAppealStatus::GRANTED,
                    'homologation_appeal_allowed' => false,
                    'homologation_allow_resubmission' => false,
                    'homologation_appeal_deadline' => null,
                    'homologation_appeal_decision_notes' => $cleanNotes,
                    'homologation_appeal_resolved_at' => $now,
                    'homologation_appeal_resolved_by' => $admin->id,
                ]);
            } else {
                $submission->update([
                    'homologation_status' => HomologationStatus::REJECTED,
                    'homologated_at' => $now,
                    'homologated_by' => $admin->id,
                    'homologation_appeal_status' => HomologationAppealStatus::DENIED,
                    'homologation_appeal_allowed' => false,
                    'homologation_allow_resubmission' => false,
                    'homologation_appeal_decision_notes' => $cleanNotes,
                    'homologation_appeal_resolved_at' => $now,
                    'homologation_appeal_resolved_by' => $admin->id,
                ]);
            }

            SubmissionHomologationEvent::create([
                'submission_id' => $submission->id,
                'actor_id' => $admin->id,
                'action' => $grant ? HomologationEventAction::APPEAL_GRANTED : HomologationEventAction::APPEAL_DENIED,
                'notes' => $cleanNotes,
            ]);

            $decisionLabel = $grant ? 'deferido' : 'indeferido';

            $this->auditLogger->log(
                challenge: $challenge,
                event: ChallengeAuditEvent::APPEAL_RESOLVED,
                summary: "Recurso da submissão #{$submission->id} (\"{$submission->title}\") {$decisionLabel}.",
                actor: $admin,
                metadata: [
                    'submission_id' => $submission->id,
                    'decision' => $grant ? 'Deferido' : 'Indeferido',
                    'notes' => $cleanNotes,
                ],
            );

            $fresh = $submission->fresh(['challenge', 'candidate', 'homologator', 'appealResolver', 'homologationEvents.actor']);
            $fresh->candidate?->notify(new HomologationAppealResolved($fresh));

            return $fresh;
        });
    }
}
