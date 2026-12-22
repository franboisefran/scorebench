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
        });
    }
}
