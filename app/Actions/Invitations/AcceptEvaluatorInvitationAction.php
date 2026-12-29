<?php

declare(strict_types=1);

namespace App\Actions\Invitations;

use App\Domain\Evaluation\Exceptions\InvitationException;
use App\Enums\ChallengeAuditEvent;
use App\Enums\ChallengeStatus;
use App\Enums\InvitationStatus;
use App\Enums\UserRole;
use App\Models\EvaluatorInvitation;
use App\Models\User;
use App\Support\ChallengeAuditLogger;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

final readonly class AcceptEvaluatorInvitationAction
{
    public function __construct(
        private ChallengeAuditLogger $auditLogger = new ChallengeAuditLogger,
    ) {}

    /**
     * @return array{invitation: EvaluatorInvitation, user: User, createdNewUser: bool}
     */
    public function execute(
        string $plainToken,
        ?string $name = null,
        ?string $password = null,
    ): array {
        $tokenHash = hash('sha256', $plainToken);

        return DB::transaction(function () use ($tokenHash, $name, $password): array {
            $invitation = EvaluatorInvitation::query()
                ->with('challenge')
                ->where('token_hash', $tokenHash)
                ->lockForUpdate()
                ->first();

            return $this->processAcceptance($invitation, $name, $password);
        });
    }

    /**
     * @return array{invitation: EvaluatorInvitation, user: User, createdNewUser: bool}
     */
    public function executeForInvitation(EvaluatorInvitation $invitation): array
    {
        return DB::transaction(function () use ($invitation): array {
            $locked = EvaluatorInvitation::query()
                ->with('challenge')
                ->whereKey($invitation->id)
                ->lockForUpdate()
                ->first();

            return $this->processAcceptance($locked, null, null);
        });
    }

    /**
     * @return array{invitation: EvaluatorInvitation, user: User, createdNewUser: bool}
     */
    private function processAcceptance(
        ?EvaluatorInvitation $invitation,
        ?string $name,
        ?string $password,
    ): array {
        if ($invitation === null || ! $invitation->isPending() || $invitation->challenge === null) {
            throw InvitationException::invalidOrExpired();
        }

        if ($invitation->challenge->status === ChallengeStatus::CLOSED) {
            throw InvitationException::challengeClosed();
        }

        $user = User::query()
            ->whereRaw('LOWER(email) = ?', [Str::lower($invitation->email)])
            ->first();
        $createdNewUser = false;

        if ($user !== null) {
            if (! $user->isEvaluator()) {
                throw InvitationException::userHasIncompatibleRole($user->role);
            }
        } else {
            $cleanName = trim((string) $name);
            $cleanPassword = (string) $password;

            if ($cleanName === '' || $cleanPassword === '') {
                throw InvitationException::missingAccountDetails();
            }

            $user = new User([
                'name' => $cleanName,
                'email' => Str::lower($invitation->email),
                'password' => $cleanPassword,
            ]);
            $user->role = UserRole::EVALUATOR;
            $user->email_verified_at = now();
            $user->save();

            $createdNewUser = true;
        }

        $invitation->challenge->evaluators()->syncWithoutDetaching([$user->id]);

        $invitation->update([
            'status' => InvitationStatus::ACCEPTED,
            'accepted_user_id' => $user->id,
            'responded_at' => now(),
        ]);

        $this->auditLogger->log(
            challenge: $invitation->challenge,
            event: ChallengeAuditEvent::INVITATION_ACCEPTED,
            summary: "{$user->name} ({$user->email}) aceitou o convite para compor a banca",
            actor: $user,
            metadata: [
                'email' => $user->email,
                'created_account' => $createdNewUser ? 'Sim' : 'Não',
            ],
        );

        return [
            'invitation' => $invitation->fresh(['challenge']),
            'user' => $user,
            'createdNewUser' => $createdNewUser,
        ];
    }
}
