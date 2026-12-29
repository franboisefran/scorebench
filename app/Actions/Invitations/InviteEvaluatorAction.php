<?php

declare(strict_types=1);

namespace App\Actions\Invitations;

use App\Domain\Evaluation\Exceptions\InvitationException;
use App\Enums\ChallengeAuditEvent;
use App\Enums\ChallengeStatus;
use App\Enums\InvitationStatus;
use App\Mail\EvaluatorInvitationMail;
use App\Models\Challenge;
use App\Models\EvaluatorInvitation;
use App\Models\User;
use App\Support\ChallengeAuditLogger;
use Carbon\CarbonInterface;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;

final readonly class InviteEvaluatorAction
{
    public function __construct(
        private ChallengeAuditLogger $auditLogger = new ChallengeAuditLogger,
    ) {}

    public function execute(
        User $inviter,
        Challenge $challenge,
        string $email,
        ?string $name = null,
        ?int $expiresInDays = null,
        ?CarbonInterface $expiresAt = null,
    ): EvaluatorInvitation {
        if (! $inviter->isAdmin()) {
            throw InvitationException::onlyAdminCanInvite();
        }

        if ($challenge->status === ChallengeStatus::CLOSED) {
            throw InvitationException::challengeClosed();
        }

        $resolvedExpiresAt = $this->resolveExpiration($challenge, $expiresAt, $expiresInDays);

        $normalizedEmail = Str::lower(trim($email));
        $normalizedName = $name !== null && trim($name) !== '' ? trim($name) : null;

        $existingUser = User::query()
            ->whereRaw('LOWER(email) = ?', [$normalizedEmail])
            ->first();

        if ($existingUser !== null) {
            if (! $existingUser->isEvaluator()) {
                throw InvitationException::userHasIncompatibleRole($existingUser->role);
            }

            if ($challenge->evaluators()->whereKey($existingUser->id)->exists()) {
                throw InvitationException::alreadyEvaluator();
            }
        }

        $hasActiveInvite = EvaluatorInvitation::query()
            ->where('challenge_id', $challenge->id)
            ->whereRaw('LOWER(email) = ?', [$normalizedEmail])
            ->where('status', InvitationStatus::PENDING->value)
            ->where('expires_at', '>', now())
            ->exists();

        if ($hasActiveInvite) {
            throw InvitationException::duplicatePendingInvitation();
        }

        $plainToken = Str::random(64);
        $tokenHash = hash('sha256', $plainToken);

        $invitation = EvaluatorInvitation::create([
            'challenge_id' => $challenge->id,
            'invited_by' => $inviter->id,
            'name' => $normalizedName ?? $existingUser?->name,
            'email' => $normalizedEmail,
            'token_hash' => $tokenHash,
            'status' => InvitationStatus::PENDING,
            'expires_at' => $resolvedExpiresAt,
        ]);

        $this->auditLogger->log(
            challenge: $challenge,
            event: ChallengeAuditEvent::INVITATION_SENT,
            summary: "Convite de banca enviado para {$normalizedEmail}",
            actor: $inviter,
            metadata: [
                'email' => $normalizedEmail,
                'invitee_name' => $invitation->name,
            ],
        );

        Mail::to($normalizedEmail)->send(new EvaluatorInvitationMail($invitation, $plainToken));

        return $invitation->fresh(['challenge', 'inviter']);
    }

    private function resolveExpiration(
        Challenge $challenge,
        ?CarbonInterface $explicitExpiresAt,
        ?int $expiresInDays,
    ): CarbonInterface {
        if ($explicitExpiresAt !== null) {
            if (now()->greaterThanOrEqualTo($explicitExpiresAt)) {
                throw InvitationException::invitationDeadlinePassed();
            }

            return $explicitExpiresAt;
        }

        if ($expiresInDays === null && $challenge->invitation_deadline !== null) {
            if ($challenge->isPastInvitationDeadline()) {
                throw InvitationException::invitationDeadlinePassed();
            }

            return $challenge->invitation_deadline;
        }

        $days = max(1, min(30, $expiresInDays ?? 7));

        return now()->addDays($days);
    }
}
