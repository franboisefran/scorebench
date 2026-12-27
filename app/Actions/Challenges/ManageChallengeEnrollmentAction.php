<?php

declare(strict_types=1);

namespace App\Actions\Challenges;

use App\Domain\Evaluation\Exceptions\ChallengeException;
use App\Enums\ChallengeStatus;
use App\Models\Challenge;
use App\Models\User;

final readonly class ManageChallengeEnrollmentAction
{
    public function enroll(Challenge $challenge, User $candidate): void
    {
        if (! $candidate->isCandidate()) {
            throw ChallengeException::onlyCandidateCanEnroll();
        }

        if ($challenge->status !== ChallengeStatus::OPEN) {
            throw ChallengeException::challengeNotOpenForEnrollment($challenge->status);
        }

        if ($challenge->isPastDeadline()) {
            throw ChallengeException::enrollmentDeadlinePassed();
        }

        if ($challenge->isCandidateEnrolled($candidate)) {
            return;
        }

        $challenge->enrolledCandidates()->attach($candidate->id, [
            'enrolled_at' => now(),
        ]);
    }

    public function cancel(Challenge $challenge, User $candidate): void
    {
        if (! $candidate->isCandidate()) {
            throw ChallengeException::onlyCandidateCanEnroll();
        }

        if ($challenge->status !== ChallengeStatus::OPEN) {
            throw ChallengeException::cannotCancelEnrollmentInStatus($challenge->status);
        }

        $hasSubmitted = $challenge->submissions()
            ->where('candidate_id', $candidate->id)
            ->exists();

        if ($hasSubmitted) {
            throw ChallengeException::cannotCancelEnrollmentAfterSubmission();
        }

        $challenge->enrolledCandidates()->detach($candidate->id);
    }
}
