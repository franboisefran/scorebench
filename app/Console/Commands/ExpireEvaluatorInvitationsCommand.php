<?php

declare(strict_types=1);

namespace App\Console\Commands;

use App\Enums\ChallengeAuditEvent;
use App\Enums\InvitationStatus;
use App\Models\Challenge;
use App\Models\EvaluatorInvitation;
use App\Support\ChallengeAuditLogger;
use Illuminate\Console\Command;

class ExpireEvaluatorInvitationsCommand extends Command
{
    protected $signature = 'scorebench:expire-invitations';

    protected $description = 'Marca convites de avaliadores pendentes cujo prazo expirou como expirados';

    public function handle(ChallengeAuditLogger $auditLogger): int
    {
        $overdue = EvaluatorInvitation::query()
            ->with('challenge')
            ->where('status', InvitationStatus::PENDING->value)
            ->where('expires_at', '<=', now())
            ->get();

        if ($overdue->isEmpty()) {
            $this->info('Convites expirados atualizados: 0');

            return self::SUCCESS;
        }

        $expiredCount = EvaluatorInvitation::query()
            ->whereIn('id', $overdue->pluck('id')->all())
            ->where('status', InvitationStatus::PENDING->value)
            ->update([
                'status' => InvitationStatus::EXPIRED->value,
                'updated_at' => now(),
            ]);

        foreach ($overdue->groupBy('challenge_id') as $group) {
            $challenge = $group->first()?->challenge;

            if (! $challenge instanceof Challenge) {
                continue;
            }

            $emails = $group->pluck('email')->values()->all();
            $count = count($emails);

            $auditLogger->log(
                challenge: $challenge,
                event: ChallengeAuditEvent::INVITATION_EXPIRED,
                summary: $count === 1
                    ? "Convite expirado automaticamente para {$emails[0]}"
                    : "{$count} convites de banca expiraram automaticamente",
                actor: null,
                metadata: [
                    'expired_count' => $count,
                    'emails' => implode(', ', $emails),
                ],
                actorLabel: 'Scheduler automático',
            );
        }

        $this->info("Convites expirados atualizados: {$expiredCount}.");

        return self::SUCCESS;
    }
}
