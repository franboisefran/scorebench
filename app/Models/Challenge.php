<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\ChallengeDifficulty;
use App\Enums\ChallengeStatus;
use App\Enums\InvitationStatus;
use App\Enums\SubmissionFormat;
use Database\Factories\ChallengeFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Carbon;

class Challenge extends Model
{
    /** @use HasFactory<ChallengeFactory> */
    use HasFactory;

    use SoftDeletes;

    /**
     * @var list<string>
     */
    protected $fillable = [
        'created_by',
        'title',
        'slug',
        'description',
        'track',
        'difficulty',
        'allowed_languages',
        'submission_format',
        'submission_deadline',
        'invitation_deadline',
        'starter_url',
        'briefing_path',
        'briefing_original_name',
        'briefing_size',
        'formula',
        'passing_score',
        'blind_review',
        'divergence_threshold',
        'evaluators_per_submission',
        'status',
        'closed_at',
        'closure_reason',
        'closure_document_path',
        'closure_document_original_name',
        'closure_document_size',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'difficulty' => ChallengeDifficulty::class,
            'allowed_languages' => 'array',
            'submission_format' => SubmissionFormat::class,
            'submission_deadline' => 'datetime',
            'invitation_deadline' => 'datetime',
            'briefing_size' => 'integer',
            'passing_score' => 'float',
            'blind_review' => 'boolean',
            'divergence_threshold' => 'float',
            'evaluators_per_submission' => 'integer',
            'status' => ChallengeStatus::class,
            'closed_at' => 'datetime',
            'closure_document_size' => 'integer',
        ];
    }

    public function hasBriefing(): bool
    {
        return $this->briefing_path !== null && $this->briefing_path !== '';
    }

    public function hasClosureDocument(): bool
    {
        return $this->closure_document_path !== null && $this->closure_document_path !== '';
    }

    public function deletableAfter(): ?Carbon
    {
        if ($this->status !== ChallengeStatus::CLOSED) {
            return null;
        }

        $closedReference = $this->closed_at ?? $this->updated_at ?? now();
        $cooldownDays = max(0, (int) config('scorebench.closed_challenge_delete_after_days', 30));

        return $closedReference->copy()->addDays($cooldownDays);
    }

    public function canBeDeletedNow(): bool
    {
        if ($this->status === ChallengeStatus::DRAFT) {
            return true;
        }

        if ($this->status !== ChallengeStatus::CLOSED) {
            return false;
        }

        $availableAt = $this->deletableAfter();

        return $availableAt !== null && now()->greaterThanOrEqualTo($availableAt);
    }

    public function isPastDeadline(): bool
    {
        return $this->submission_deadline !== null && now()->greaterThan($this->submission_deadline);
    }

    public function isPastInvitationDeadline(): bool
    {
        return $this->invitation_deadline !== null && now()->greaterThan($this->invitation_deadline);
    }

    public function isBlindFor(?User $user): bool
    {
        if (! $this->blind_review || $this->status === ChallengeStatus::CLOSED) {
            return false;
        }

        return $user !== null && $user->isEvaluator();
    }

    public function activePendingInvitationsCount(): int
    {
        return $this->invitations()
            ->where('status', InvitationStatus::PENDING->value)
            ->where('expires_at', '>', now())
            ->count();
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function criteria(): HasMany
    {
        return $this->hasMany(Criterion::class)
            ->orderBy('sort_order')
            ->orderBy('id');
    }

    public function evaluators(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'challenge_evaluators', 'challenge_id', 'evaluator_id')
            ->withTimestamps();
    }

    public function submissions(): HasMany
    {
        return $this->hasMany(Submission::class);
    }

    public function assignments(): HasMany
    {
        return $this->hasMany(EvaluationAssignment::class);
    }

    public function invitations(): HasMany
    {
        return $this->hasMany(EvaluatorInvitation::class)->latest('id');
    }

    public function enrolledCandidates(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'challenge_enrollments', 'challenge_id', 'candidate_id')
            ->withPivot('enrolled_at')
            ->withTimestamps();
    }

    public function isCandidateEnrolled(?User $user): bool
    {
        if ($user === null || ! $user->isCandidate()) {
            return false;
        }

        return $this->enrolledCandidates()
            ->whereKey($user->id)
            ->exists();
    }

    public function amendments(): HasMany
    {
        return $this->hasMany(ChallengeAmendment::class)->orderByDesc('number');
    }

    public function auditLogs(): HasMany
    {
        return $this->hasMany(ChallengeAuditLog::class);
    }
}
