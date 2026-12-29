<?php

declare(strict_types=1);

namespace App\Console\Commands;

use App\Enums\InvitationStatus;
use App\Models\EvaluatorInvitation;
use Illuminate\Console\Command;

class ExpireEvaluatorInvitationsCommand extends Command
{
    protected $signature = 'scorebench:expire-invitations';

    protected $description = 'Marca convites de avaliadores pendentes cujo prazo expirou como expirados';

    public function handle(): int
    {
        $expiredCount = EvaluatorInvitation::query()
            ->where('status', InvitationStatus::PENDING->value)
            ->where('expires_at', '<=', now())
            ->update([
                'status' => InvitationStatus::EXPIRED->value,
                'updated_at' => now(),
            ]);

        $this->info("Convites expirados atualizados: {$expiredCount}");

        return self::SUCCESS;
    }
}
