<?php

declare(strict_types=1);

namespace App\Policies;

use App\Enums\ChallengeStatus;
use App\Models\Challenge;
use App\Models\Submission;
use App\Models\User;

class SubmissionPolicy
{
    public function create(User $user, Challenge $challenge): bool
    {
        if (! $user->isCandidate() || $challenge->status !== ChallengeStatus::OPEN) {
            return false;
        }

        if ($challenge->isPastDeadline()) {
            return false;
        }

        if (! $challenge->isCandidateEnrolled($user)) {
            return false;
        }

        return ! $challenge->submissions()
            ->where('candidate_id', $user->id)
            ->exists();
    }

    public function view(User $user, Submission $submission): bool
    {
        if ($user->isAdmin()) {
            return true;
        }

        if ($user->isCandidate()) {
            return $submission->candidate_id === $user->id;
        }

        if ($user->isEvaluator()) {
            return $submission->assignments()
                ->where('evaluator_id', $user->id)
                ->exists();
        }

        return false;
    }

    public function downloadCertificate(User $user, Submission $submission): bool
    {
        $submission->loadMissing('challenge');

        if ($submission->challenge?->status !== ChallengeStatus::CLOSED) {
            return false;
        }

        return $user->isAdmin() || $submission->candidate_id === $user->id;
    }

    public function appeal(User $user, Submission $submission): bool
    {
        return $user->isCandidate() && $submission->candidate_id === $user->id;
    }
}
