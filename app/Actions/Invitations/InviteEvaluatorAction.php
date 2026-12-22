<?php

declare(strict_types=1);

namespace App\Actions\Invitations;

use App\Domain\Evaluation\Exceptions\InvitationException;
use App\Enums\ChallengeStatus;
use App\Enums\InvitationStatus;
use App\Mail\EvaluatorInvitationMail;
use App\Models\Challenge;
use App\Models\EvaluatorInvitation;
use App\Models\User;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;

final readonly class InviteEvaluatorAction
{
    public function execute(
        User $inviter,
        Challenge $challenge,
        string $email,
        ?string $name = null,
        int $expiresInDays = 7,
    ): EvaluatorInvitation {
        if (! $inviter->isAdmin()) {
            throw InvitationException::onlyAdminCanInvite();
        }

        if ($challenge->status === ChallengeStatus::CLOSED) {
            throw InvitationException::challengeClosed();
        }

        $normalizedEmail = Str::lower(trim($email));
        $normalizedName = $name !== null && trim($name) !== '' ? trim($name) : null;

        $existingUser = User::query()->where('email', $normalizedEmail)->first();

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
            ->where('email', $normalizedEmail)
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
            'expires_at' => now()->addDays(max(1, min(30, $expiresInDays))),
        ]);

        Mail::to($normalizedEmail)->send(new EvaluatorInvitationMail($invitation, $plainToken));

        return $invitation->fresh(['challenge', 'inviter']);
    }
}
