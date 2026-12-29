<?php

declare(strict_types=1);

namespace App\Policies;

use App\Enums\ChallengeStatus;
use App\Models\Challenge;
use App\Models\User;

class ChallengePolicy
{
    public function viewAny(User $user): bool
    {
        return true;
    }

    public function view(User $user, Challenge $challenge): bool
    {
        if ($user->isAdmin()) {
            return true;
        }

        if ($user->isEvaluator()) {
            return $challenge->evaluators()
                ->whereKey($user->id)
                ->exists();
        }

        if ($challenge->status === ChallengeStatus::DRAFT) {
            return false;
        }

        return $user->isCandidate();
    }

    public function create(User $user): bool
    {
        return $user->isAdmin();
    }

    public function update(User $user, Challenge $challenge): bool
    {
        return $user->isAdmin();
    }

    public function delete(User $user, Challenge $challenge): bool
    {
        return $user->isAdmin();
    }

    public function allocate(User $user, Challenge $challenge): bool
    {
        return $user->isAdmin();
    }

    public function manageEvaluators(User $user, Challenge $challenge): bool
    {
        return $user->isAdmin();
    }

    public function viewAudit(User $user, Challenge $challenge): bool
    {
        return $user->isAdmin();
    }

    public function viewRanking(User $user, Challenge $challenge): bool
    {
        if ($user->isAdmin()) {
            return true;
        }

        if ($user->isEvaluator()) {
            return in_array($challenge->status, [ChallengeStatus::EVALUATING, ChallengeStatus::CLOSED], true)
                && $challenge->evaluators()->whereKey($user->id)->exists();
        }

        return $challenge->status === ChallengeStatus::CLOSED;
    }

    public function enroll(User $user, Challenge $challenge): bool
    {
        return $user->isCandidate()
            && $challenge->status === ChallengeStatus::OPEN
            && ! $challenge->isPastDeadline();
    }
}
