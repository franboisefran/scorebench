<?php

declare(strict_types=1);

namespace App\Actions\Evaluation;

use App\Domain\Evaluation\Exceptions\EvaluationWorkflowException;
use App\Enums\AssignmentStatus;
use App\Enums\ChallengeStatus;
use App\Enums\HomologationStatus;
use App\Models\Challenge;
use App\Models\Submission;
use App\Models\User;
use Illuminate\Support\Facades\DB;

final readonly class HomologateSubmissionAction
{
    public function execute(
        User $admin,
        Submission $submission,
        HomologationStatus $status,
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

        $cleanNotes = $notes !== null && trim($notes) !== '' ? trim($notes) : null;

        if ($status === HomologationStatus::REJECTED && $cleanNotes === null) {
            throw EvaluationWorkflowException::homologationRejectionRequiresNotes();
        }

        return DB::transaction(function () use ($admin, $submission, $status, $cleanNotes): Submission {
            $submission->update([
                'homologation_status' => $status,
                'homologation_notes' => $cleanNotes,
                'homologated_at' => $status === HomologationStatus::PENDING ? null : now(),
                'homologated_by' => $status === HomologationStatus::PENDING ? null : $admin->id,
            ]);

            if ($status === HomologationStatus::REJECTED) {
                $submission->assignments()
                    ->where('status', AssignmentStatus::PENDING->value)
                    ->delete();
            }

            return $submission->fresh(['homologator']);
        });
    }

    public function approveAllPending(User $admin, Challenge $challenge): int
    {
        if (! in_array($challenge->status, [ChallengeStatus::OPEN, ChallengeStatus::EVALUATING], true)) {
            throw EvaluationWorkflowException::challengeNotAcceptingHomologation($challenge->status);
        }

        return $challenge->submissions()
            ->where('homologation_status', HomologationStatus::PENDING->value)
            ->update([
                'homologation_status' => HomologationStatus::APPROVED->value,
                'homologated_at' => now(),
                'homologated_by' => $admin->id,
            ]);
    }
}
