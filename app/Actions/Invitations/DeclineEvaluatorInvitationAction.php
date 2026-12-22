<?php

declare(strict_types=1);

namespace App\Actions\Invitations;

use App\Domain\Evaluation\Exceptions\InvitationException;
use App\Enums\InvitationStatus;
use App\Models\EvaluatorInvitation;
use Illuminate\Support\Facades\DB;

final readonly class DeclineEvaluatorInvitationAction
{
    public function execute(string $plainToken, ?string $reason = null): EvaluatorInvitation
    {
        $tokenHash = hash('sha256', $plainToken);

        return DB::transaction(function () use ($tokenHash, $reason): EvaluatorInvitation {
            $invitation = EvaluatorInvitation::query()
                ->where('token_hash', $tokenHash)
                ->lockForUpdate()
                ->first();

            return $this->processDecline($invitation, $reason);
        });
    }

    public function executeForInvitation(EvaluatorInvitation $invitation, ?string $reason = null): EvaluatorInvitation
    {
        return DB::transaction(function () use ($invitation, $reason): EvaluatorInvitation {
            $locked = EvaluatorInvitation::query()
                ->whereKey($invitation->id)
                ->lockForUpdate()
                ->first();

            return $this->processDecline($locked, $reason);
        });
    }

    private function processDecline(?EvaluatorInvitation $invitation, ?string $reason): EvaluatorInvitation
    {
        if ($invitation === null || ! $invitation->isPending()) {
            throw InvitationException::invalidOrExpired();
        }

        $cleanReason = $reason !== null && trim($reason) !== '' ? trim($reason) : null;

        $invitation->update([
            'status' => InvitationStatus::DECLINED,
            'decline_reason' => $cleanReason,
            'responded_at' => now(),
        ]);

        return $invitation->fresh();
    }
}
