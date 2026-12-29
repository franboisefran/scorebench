<?php

declare(strict_types=1);

namespace App\Actions\Invitations;

use App\Domain\Evaluation\Exceptions\InvitationException;
use App\Enums\ChallengeAuditEvent;
use App\Enums\InvitationStatus;
use App\Models\EvaluatorInvitation;
use App\Models\User;
use App\Support\ChallengeAuditLogger;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

final readonly class DeclineEvaluatorInvitationAction
{
    public function __construct(
        private ChallengeAuditLogger $auditLogger = new ChallengeAuditLogger,
    ) {}

    public function execute(string $plainToken, ?string $reason = null): EvaluatorInvitation
    {
        $tokenHash = hash('sha256', $plainToken);

        return DB::transaction(function () use ($tokenHash, $reason): EvaluatorInvitation {
            $invitation = EvaluatorInvitation::query()
                ->with('challenge')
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
                ->with('challenge')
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

        if ($invitation->challenge !== null) {
            $inviteeLabel = $invitation->name !== null && trim($invitation->name) !== ''
                ? "{$invitation->name} ({$invitation->email})"
                : $invitation->email;

            $authenticated = Auth::user();

            $this->auditLogger->log(
                challenge: $invitation->challenge,
                event: ChallengeAuditEvent::INVITATION_DECLINED,
                summary: "{$inviteeLabel} recusou o convite de banca",
                actor: $authenticated instanceof User ? $authenticated : null,
                metadata: [
                    'email' => $invitation->email,
                    'reason' => $cleanReason,
                ],
                actorLabel: $inviteeLabel,
            );
        }

        return $invitation->fresh();
    }
}
