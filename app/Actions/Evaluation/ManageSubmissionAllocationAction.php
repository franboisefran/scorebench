<?php

declare(strict_types=1);

namespace App\Actions\Evaluation;

use App\Domain\Evaluation\Exceptions\SubmissionAllocationException;
use App\Enums\AssignmentStatus;
use App\Enums\ChallengeStatus;
use App\Enums\UserRole;
use App\Models\Challenge;
use App\Models\EvaluationAssignment;
use App\Models\Submission;
use App\Models\User;
use App\Notifications\EvaluationsAllocated;

final readonly class ManageSubmissionAllocationAction
{
    public function assign(Challenge $challenge, Submission $submission, User $evaluator): EvaluationAssignment
    {
        $this->ensureAllocatableContext($challenge, $submission);
        $this->ensureEligibleEvaluator($challenge, $submission, $evaluator);

        $assignment = EvaluationAssignment::create([
            'challenge_id' => $challenge->id,
            'submission_id' => $submission->id,
            'evaluator_id' => $evaluator->id,
            'status' => AssignmentStatus::PENDING,
        ]);

        $evaluator->notify(new EvaluationsAllocated($challenge, 1));

        return $assignment;
    }

    public function reassign(
        Challenge $challenge,
        Submission $submission,
        EvaluationAssignment $assignment,
        User $newEvaluator,
    ): EvaluationAssignment {
        $this->ensureAllocatableContext($challenge, $submission);

        if ($assignment->status === AssignmentStatus::COMPLETED) {
            throw SubmissionAllocationException::assignmentAlreadyCompleted();
        }

        if ($assignment->evaluator_id === $newEvaluator->id) {
            return $assignment;
        }

        $this->ensureEligibleEvaluator($challenge, $submission, $newEvaluator, ignoreAssignmentId: $assignment->id);

        $assignment->update([
            'evaluator_id' => $newEvaluator->id,
        ]);

        $newEvaluator->notify(new EvaluationsAllocated($challenge, 1));

        return $assignment->refresh();
    }

    public function remove(Challenge $challenge, Submission $submission, EvaluationAssignment $assignment): void
    {
        $this->ensureAllocatableContext($challenge, $submission);

        if ($assignment->status === AssignmentStatus::COMPLETED) {
            throw SubmissionAllocationException::assignmentAlreadyCompleted();
        }

        $assignment->delete();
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
