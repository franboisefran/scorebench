<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class UserProfile extends Model
{
    /**
     * @var list<string>
     */
    protected $fillable = [
        'user_id',
        'headline',
        'bio',
        'location',
        'avatar_path',
        'avatar_mime',
        'github_url',
        'linkedin_url',
        'portfolio_url',
        'skills',
        'specialties',
        'is_available_for_review',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'skills' => 'array',
            'specialties' => 'array',
            'is_available_for_review' => 'boolean',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function hasAvatar(): bool
    {
        return $this->avatar_path !== null && $this->avatar_path !== '';
    }
}
