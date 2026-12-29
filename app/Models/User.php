<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\UserRole;
use App\Support\NotificationPreferences;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;

class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, Notifiable;

    /**
     * @var list<string>
     */
    protected $fillable = [
        'name',
        'email',
        'password',
    ];

    /**
     * @var list<string>
     */
    protected $hidden = [
        'password',
        'remember_token',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'role' => UserRole::class,
            'notification_preferences' => 'array',
        ];
    }

    public function isAdmin(): bool
    {
        return $this->role === UserRole::ADMIN;
    }

    public function isEvaluator(): bool
    {
        return $this->role === UserRole::EVALUATOR;
    }

    public function isCandidate(): bool
    {
        return $this->role === UserRole::CANDIDATE;
    }

    public function createdChallenges(): HasMany
    {
        return $this->hasMany(Challenge::class, 'created_by');
    }

    public function assignedChallenges(): BelongsToMany
    {
        return $this->belongsToMany(Challenge::class, 'challenge_evaluators', 'evaluator_id', 'challenge_id')
            ->withTimestamps();
    }

    public function submissions(): HasMany
    {
        return $this->hasMany(Submission::class, 'candidate_id');
    }

    public function evaluationAssignments(): HasMany
    {
        return $this->hasMany(EvaluationAssignment::class, 'evaluator_id');
    }

    public function enrolledChallenges(): BelongsToMany
    {
        return $this->belongsToMany(Challenge::class, 'challenge_enrollments', 'candidate_id', 'challenge_id')
            ->withPivot('enrolled_at')
            ->withTimestamps();
    }

    public function hasPublicProfile(): bool
    {
        return $this->isAdmin() || $this->isEvaluator();
    }

    public function profile(): HasOne
    {
        return $this->hasOne(UserProfile::class);
    }

    /**
     * @return array<string, bool>
     */
    public function emailNotificationPreferences(): array
    {
        return NotificationPreferences::resolveEmailPreferences($this->notification_preferences);
    }

    public function wantsEmailFor(string $category): bool
    {
        return NotificationPreferences::wantsEmailFor($this->notification_preferences, $category);
    }
}
