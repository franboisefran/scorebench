<?php

declare(strict_types=1);

namespace App\Support;

use App\Enums\ChallengeAuditEvent;
use App\Models\Challenge;
use App\Models\ChallengeAuditLog;
use App\Models\User;
use Illuminate\Support\Facades\Auth;

final readonly class ChallengeAuditLogger
{
    /**
     * @param  array<string, mixed>|null  $metadata
     */
    public function log(
        Challenge $challenge,
        ChallengeAuditEvent $event,
        string $summary,
        ?User $actor = null,
        ?array $metadata = null,
        ?string $actorLabel = null,
    ): ChallengeAuditLog {
        $resolvedActor = $actor;

        if ($resolvedActor === null && $actorLabel === null) {
            $authenticated = Auth::user();
            if ($authenticated instanceof User) {
                $resolvedActor = $authenticated;
            }
        }

        $cleanMetadata = $metadata !== null
            ? array_filter($metadata, static fn (mixed $value): bool => $value !== null && $value !== '')
            : null;

        return ChallengeAuditLog::create([
            'challenge_id' => $challenge->id,
            'actor_id' => $resolvedActor?->id,
            'actor_label' => $actorLabel ?? $resolvedActor?->name,
            'category' => $event->category(),
            'event' => $event,
            'summary' => $summary,
            'metadata' => $cleanMetadata !== [] ? $cleanMetadata : null,
        ]);
    }
}
