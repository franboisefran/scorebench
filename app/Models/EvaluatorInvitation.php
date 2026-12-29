<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\InvitationStatus;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class EvaluatorInvitation extends Model
{
    /**
     * @var list<string>
     */
    protected $fillable = [
        'challenge_id',
        'invited_by',
        'accepted_user_id',
        'name',
        'email',
        'token_hash',
        'status',
        'decline_reason',
        'expires_at',
        'responded_at',
    ];

    /**
     * @var list<string>
     */
    protected $hidden = [
        'token_hash',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'status' => InvitationStatus::class,
            'expires_at' => 'datetime',
            'responded_at' => 'datetime',
        ];
    }

    public function isExpired(): bool
    {
        return $this->status === InvitationStatus::EXPIRED || now()->greaterThan($this->expires_at);
    }

    public function isPending(): bool
    {
        return $this->status === InvitationStatus::PENDING && ! $this->isExpired();
    }

    public function challenge(): BelongsTo
    {
        return $this->belongsTo(Challenge::class);
    }

    public function inviter(): BelongsTo
    {
        return $this->belongsTo(User::class, 'invited_by');
    }

    public function acceptedUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'accepted_user_id');
    }
}
