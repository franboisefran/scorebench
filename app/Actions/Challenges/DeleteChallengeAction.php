<?php

declare(strict_types=1);

namespace App\Actions\Challenges;

use App\Domain\Evaluation\Exceptions\ChallengeException;
use App\Enums\ChallengeStatus;
use App\Models\Challenge;
use Illuminate\Support\Facades\Storage;

final readonly class DeleteChallengeAction
{
    public function execute(Challenge $challenge, ?string $confirmationSlug = null): void
    {
        if ($challenge->status === ChallengeStatus::DRAFT) {
            $briefingPath = $challenge->briefing_path;

            $challenge->forceDelete();

            if ($briefingPath !== null && $briefingPath !== '') {
                Storage::delete($briefingPath);
            }

            return;
        }

        if ($challenge->status !== ChallengeStatus::CLOSED) {
            throw ChallengeException::cannotDeleteActiveChallenge($challenge->status);
        }

        $availableAt = $challenge->deletableAfter();

        if ($availableAt !== null && now()->lessThan($availableAt)) {
            throw ChallengeException::closedChallengeDeletionCooldown($availableAt);
        }

        if (trim((string) $confirmationSlug) !== $challenge->slug) {
            throw ChallengeException::invalidConfirmationSlug();
        }

        $challenge->delete();
    }
}
