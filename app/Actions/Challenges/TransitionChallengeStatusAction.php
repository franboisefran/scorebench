<?php

declare(strict_types=1);

namespace App\Actions\Challenges;

use App\Domain\Evaluation\Exceptions\ChallengeException;
use App\Enums\ChallengeStatus;
use App\Models\Challenge;

final readonly class TransitionChallengeStatusAction
{
    public function execute(Challenge $challenge, ChallengeStatus $targetStatus): Challenge
    {
        $allowedTransitions = match ($challenge->status) {
            ChallengeStatus::DRAFT => [ChallengeStatus::OPEN],
            ChallengeStatus::OPEN => [ChallengeStatus::EVALUATING, ChallengeStatus::CLOSED],
            ChallengeStatus::EVALUATING => [ChallengeStatus::CLOSED],
            ChallengeStatus::CLOSED => [],
        };

        if (! in_array($targetStatus, $allowedTransitions, true)) {
            throw ChallengeException::invalidStatusTransition($challenge->status, $targetStatus);
        }

        if ($challenge->status === ChallengeStatus::DRAFT && $targetStatus === ChallengeStatus::OPEN) {
            $pendingInvitations = $challenge->activePendingInvitationsCount();

            if ($pendingInvitations > 0) {
                throw ChallengeException::pendingInvitationsBlockOpening($pendingInvitations);
            }

            $confirmedEvaluators = $challenge->evaluators()->count();

            if ($confirmedEvaluators < $challenge->evaluators_per_submission) {
                throw ChallengeException::insufficientConfirmedEvaluatorsToOpen(
                    $confirmedEvaluators,
                    $challenge->evaluators_per_submission,
                );
            }
        }

        $attributes = ['status' => $targetStatus];

        if ($targetStatus === ChallengeStatus::CLOSED && $challenge->closed_at === null) {
            $attributes['closed_at'] = now();
        }

        $challenge->update($attributes);

        return $challenge->refresh();
    }
}
