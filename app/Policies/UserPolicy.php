<?php

declare(strict_types=1);

namespace App\Policies;

use App\Enums\ChallengeStatus;
use App\Models\User;
use Illuminate\Auth\Access\Response;
use Illuminate\Database\Eloquent\Builder;

class UserPolicy
{
    public function view(?User $viewer, User $target): Response|bool
    {
        if ($target->hasPublicProfile()) {
            return true;
        }

        if ($viewer === null) {
            return Response::denyAsNotFound();
        }

        if ($viewer->is($target) || $viewer->isAdmin()) {
            return true;
        }

        if ($viewer->isEvaluator()) {
            if ($this->hasActiveBlindParticipation($target)) {
                return Response::denyAsNotFound();
            }

            return true;
        }

        return Response::denyAsNotFound();
    }

    public function update(User $viewer, User $target): bool
    {
        return $viewer->is($target);
    }

    private function hasActiveBlindParticipation(User $candidate): bool
    {
        if (! $candidate->isCandidate()) {
            return false;
        }

        $activeBlindChallenge = static function (Builder $query): void {
            $query
                ->where('challenges.blind_review', true)
                ->where('challenges.status', '!=', ChallengeStatus::CLOSED->value);
        };

        if ($candidate->submissions()->whereHas('challenge', $activeBlindChallenge)->exists()) {
            return true;
        }

        return $candidate->enrolledChallenges()
            ->where($activeBlindChallenge)
            ->exists();
    }
}
