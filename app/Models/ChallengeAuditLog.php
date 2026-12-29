<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\ChallengeAuditCategory;
use App\Enums\ChallengeAuditEvent;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ChallengeAuditLog extends Model
{
    /**
     * @var list<string>
     */
    protected $fillable = [
        'challenge_id',
        'actor_id',
        'actor_label',
        'category',
        'event',
        'summary',
        'metadata',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'category' => ChallengeAuditCategory::class,
            'event' => ChallengeAuditEvent::class,
            'metadata' => 'array',
        ];
    }

    public function challenge(): BelongsTo
    {
        return $this->belongsTo(Challenge::class);
    }

    public function actor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'actor_id');
    }

    public function resolvedActorName(): string
    {
        if ($this->actor !== null) {
            return $this->actor->name;
        }

        if ($this->actor_label !== null && trim($this->actor_label) !== '') {
            return $this->actor_label;
        }

        return 'Sistema';
    }
}
