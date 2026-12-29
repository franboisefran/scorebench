<?php

declare(strict_types=1);

namespace App\Actions\Evaluation;

use App\Domain\Evaluation\Exceptions\SubmissionAllocationException;
use App\Enums\AssignmentStatus;
use App\Enums\ChallengeAuditEvent;
use App\Enums\ChallengeStatus;
use App\Enums\UserRole;
use App\Models\Challenge;
use App\Models\EvaluationAssignment;
use App\Models\Submission;
use App\Models\User;
use App\Notifications\EvaluationsAllocated;
use App\Support\ChallengeAuditLogger;

final readonly class ManageSubmissionAllocationAction
{
    public function __construct(
        private ChallengeAuditLogger $auditLogger = new ChallengeAuditLogger,
    ) {}

    public function assign(
        Challenge $challenge,
        Submission $submission,
        User $evaluator,
        ?User $actor = null,
    ): EvaluationAssignment {
        $this->ensureAllocatableContext($challenge, $submission);
        $this->ensureEligibleEvaluator($challenge, $submission, $evaluator);

        $assignment = EvaluationAssignment::create([
            'challenge_id' => $challenge->id,
            'submission_id' => $submission->id,
            'evaluator_id' => $evaluator->id,
            'status' => AssignmentStatus::PENDING,
        ]);

        $evaluator->notify(new EvaluationsAllocated($challenge, 1));

        $this->auditLogger->log(
            challenge: $challenge,
            event: ChallengeAuditEvent::ALLOCATION_ASSIGNED,
            summary: "Avaliador {$evaluator->name} alocado manualmente à submissão #{$submission->id}",
            actor: $actor,
            metadata: [
                'submission_id' => $submission->id,
                'submission_title' => $submission->title,
                'evaluator' => $evaluator->name,
            ],
        );

        return $assignment;
    }

    public function reassign(
        Challenge $challenge,
        Submission $submission,
        EvaluationAssignment $assignment,
        User $newEvaluator,
        ?User $actor = null,
    ): EvaluationAssignment {
        $this->ensureAllocatableContext($challenge, $submission);

        if ($assignment->status === AssignmentStatus::COMPLETED) {
            throw SubmissionAllocationException::assignmentAlreadyCompleted();
        }

        if ($assignment->evaluator_id === $newEvaluator->id) {
            return $assignment;
        }

        $this->ensureEligibleEvaluator($challenge, $submission, $newEvaluator, ignoreAssignmentId: $assignment->id);

        $assignment->loadMissing('evaluator');
        $previousEvaluator = $assignment->evaluator?->name ?? "ID #{$assignment->evaluator_id}";

        $assignment->update([
            'evaluator_id' => $newEvaluator->id,
        ]);

        $newEvaluator->notify(new EvaluationsAllocated($challenge, 1));

        $this->auditLogger->log(
            challenge: $challenge,
            event: ChallengeAuditEvent::ALLOCATION_REASSIGNED,
            summary: "Avaliação da submissão #{$submission->id} reatribuída de {$previousEvaluator} para {$newEvaluator->name}",
            actor: $actor,
            metadata: [
                'submission_id' => $submission->id,
                'from_evaluator' => $previousEvaluator,
                'to_evaluator' => $newEvaluator->name,
            ],
        );

        return $assignment->refresh();
    }

    public function remove(
        Challenge $challenge,
        Submission $submission,
        EvaluationAssignment $assignment,
        ?User $actor = null,
    ): void {
        $this->ensureAllocatableContext($challenge, $submission);

        if ($assignment->status === AssignmentStatus::COMPLETED) {
            throw SubmissionAllocationException::assignmentAlreadyCompleted();
        }

        $assignment->loadMissing('evaluator');
        $evaluatorName = $assignment->evaluator?->name ?? "ID #{$assignment->evaluator_id}";

        $assignment->delete();

        $this->auditLogger->log(
            challenge: $challenge,
            event: ChallengeAuditEvent::ALLOCATION_REMOVED,
            summary: "Alocação de {$evaluatorName} removida da submissão #{$submission->id}",
            actor: $actor,
            metadata: [
                'submission_id' => $submission->id,
                'evaluator' => $evaluatorName,
            ],
        );
    }

    private function ensureAllocatableContext(Challenge $challenge, Submission $submission): void
    {
        if (! in_array($challenge->status, [ChallengeStatus::OPEN, ChallengeStatus::EVALUATING], true)) {
            throw SubmissionAllocationException::challengeNotAllocatable($challenge->status);
        }

        if (! $submission->isHomologated()) {
            throw SubmissionAllocationException::submissionNotHomologated();
        }
    }

    private function ensureEligibleEvaluator(
        Challenge $challenge,
        Submission $submission,
        User $evaluator,
        ?int $ignoreAssignmentId = null,
    ): void {
        $isConfirmedBoardEvaluator = $challenge->evaluators()
            ->where('users.id', $evaluator->id)
            ->where('users.role', UserRole::EVALUATOR->value)
            ->exists();

        if (! $isConfirmedBoardEvaluator) {
            throw SubmissionAllocationException::evaluatorNotInBoard();
        }

        if ($submission->candidate_id === $evaluator->id) {
            throw SubmissionAllocationException::evaluatorIsCandidate();
        }

        $alreadyAssigned = $submission->assignments()
            ->where('evaluator_id', $evaluator->id)
            ->when($ignoreAssignmentId !== null, static fn ($q) => $q->where('id', '!=', $ignoreAssignmentId))
            ->exists();

        if ($alreadyAssigned) {
            throw SubmissionAllocationException::evaluatorAlreadyAssigned();
        }
    }
}
