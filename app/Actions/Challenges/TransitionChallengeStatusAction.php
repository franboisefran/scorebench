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

        $challenge->update(['status' => $targetStatus]);

        return $challenge->refresh();
    }
}
