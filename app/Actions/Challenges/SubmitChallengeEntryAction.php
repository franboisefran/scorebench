<?php

declare(strict_types=1);

namespace App\Actions\Challenges;

use App\Domain\Evaluation\Exceptions\ChallengeException;
use App\Enums\ChallengeStatus;
use App\Models\Challenge;
use App\Models\Submission;
use App\Models\User;

final readonly class SubmitChallengeEntryAction
{
    public function execute(
        Challenge $challenge,
        User $candidate,
        string $title,
        ?string $repositoryUrl = null,
        ?string $notes = null,
    ): Submission {
        if (! $candidate->isCandidate()) {
            throw ChallengeException::onlyCandidateCanSubmit();
        }

        if ($challenge->status !== ChallengeStatus::OPEN) {
            throw ChallengeException::challengeNotOpenForSubmissions($challenge->status);
        }

        $alreadySubmitted = $challenge->submissions()
            ->where('candidate_id', $candidate->id)
            ->exists();

        if ($alreadySubmitted) {
            throw ChallengeException::candidateAlreadySubmitted();
        }

        return Submission::create([
            'challenge_id' => $challenge->id,
            'candidate_id' => $candidate->id,
            'title' => $title,
            'repository_url' => $repositoryUrl,
            'notes' => $notes,
            'submitted_at' => now(),
        ]);
    }
}
