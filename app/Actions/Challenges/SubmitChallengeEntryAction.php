<?php

declare(strict_types=1);

namespace App\Actions\Challenges;

use App\Domain\Evaluation\Exceptions\ChallengeException;
use App\Enums\ChallengeStatus;
use App\Enums\HomologationStatus;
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
        ?string $techStack = null,
        ?string $demoUrl = null,
        ?string $archivePath = null,
        ?string $archiveOriginalName = null,
        ?int $archiveSize = null,
    ): Submission {
        if (! $candidate->isCandidate()) {
            throw ChallengeException::onlyCandidateCanSubmit();
        }

        if ($challenge->status !== ChallengeStatus::OPEN) {
            throw ChallengeException::challengeNotOpenForSubmissions($challenge->status);
        }

        if ($challenge->isPastDeadline()) {
            throw ChallengeException::submissionDeadlinePassed();
        }

        if ($challenge->isPastDeadline()) {
            throw ChallengeException::submissionDeadlinePassed();
        }

        if (! $challenge->isCandidateEnrolled($candidate)) {
            throw ChallengeException::candidateNotEnrolled();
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
            'tech_stack' => $techStack,
            'demo_url' => $demoUrl,
            'archive_path' => $archivePath,
            'archive_original_name' => $archiveOriginalName,
            'archive_size' => $archiveSize,
            'notes' => $notes,
            'submitted_at' => now(),
            'homologation_status' => HomologationStatus::PENDING,
        ]);
    }
}
