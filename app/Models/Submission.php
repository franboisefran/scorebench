<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\ChallengeStatus;
use App\Enums\HomologationAppealStatus;
use App\Enums\HomologationStatus;
use Database\Factories\SubmissionFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Submission extends Model
{
    /** @use HasFactory<SubmissionFactory> */
    use HasFactory;

    /**
     * @var list<string>
     */
    protected $fillable = [
        'challenge_id',
        'candidate_id',
        'title',
        'repository_url',
        'tech_stack',
        'demo_url',
        'archive_path',
        'archive_original_name',
        'archive_size',
        'notes',
        'submitted_at',
        'homologation_status',
        'homologation_notes',
        'homologated_at',
        'homologated_by',
        'homologation_appeal_status',
        'homologation_appeal_allowed',
        'homologation_allow_resubmission',
        'homologation_appeal_deadline',
        'homologation_appeal_reason',
        'homologation_appealed_at',
        'homologation_appeal_decision_notes',
        'homologation_appeal_resolved_at',
        'homologation_appeal_resolved_by',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'archive_size' => 'integer',
            'submitted_at' => 'datetime',
            'homologation_status' => HomologationStatus::class,
            'homologated_at' => 'datetime',
            'homologation_appeal_status' => HomologationAppealStatus::class,
            'homologation_appeal_allowed' => 'boolean',
            'homologation_allow_resubmission' => 'boolean',
            'homologation_appeal_deadline' => 'datetime',
            'homologation_appealed_at' => 'datetime',
            'homologation_appeal_resolved_at' => 'datetime',
        ];
    }

    public function hasArchive(): bool
    {
        return $this->archive_path !== null && $this->archive_path !== '';
    }

    public function isHomologated(): bool
    {
        return $this->homologation_status === HomologationStatus::APPROVED;
    }

    public function isRejected(): bool
    {
        return $this->homologation_status === HomologationStatus::REJECTED;
    }

    public function appealStatus(): HomologationAppealStatus
    {
        return $this->homologation_appeal_status ?? HomologationAppealStatus::NONE;
    }

    public function hasPendingAppeal(): bool
    {
        return $this->appealStatus() === HomologationAppealStatus::PENDING;
    }

    public function isAppealWindowExpired(): bool
    {
        return $this->homologation_appeal_deadline !== null
            && now()->greaterThan($this->homologation_appeal_deadline);
    }

    public function canSubmitAppeal(): bool
    {
        $this->loadMissing('challenge');

        if ($this->challenge->status !== ChallengeStatus::OPEN) {
            return false;
        }

        if ($this->homologation_status !== HomologationStatus::REJECTED) {
            return false;
        }

        if (! $this->homologation_appeal_allowed) {
            return false;
        }

        if ($this->appealStatus() !== HomologationAppealStatus::NONE) {
            return false;
        }

        return ! $this->isAppealWindowExpired();
    }

    public function isDefinitivelyRejected(): bool
    {
        if ($this->homologation_status !== HomologationStatus::REJECTED) {
            return false;
        }

        if ($this->hasPendingAppeal()) {
            return false;
        }

        if ($this->appealStatus() === HomologationAppealStatus::DENIED) {
            return true;
        }

        if (! $this->homologation_appeal_allowed || $this->isAppealWindowExpired()) {
            return true;
        }

        $this->loadMissing('challenge');

        return $this->challenge->status !== ChallengeStatus::OPEN;
    }

    public function maskedCandidateLabel(): string
    {
        return sprintf('Candidato #%03d', $this->id);
    }

    public function challenge(): BelongsTo
    {
        return $this->belongsTo(Challenge::class);
    }

    public function candidate(): BelongsTo
    {
        return $this->belongsTo(User::class, 'candidate_id');
    }

    public function homologator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'homologated_by');
    }

    public function appealResolver(): BelongsTo
    {
        return $this->belongsTo(User::class, 'homologation_appeal_resolved_by');
    }

    public function assignments(): HasMany
    {
        return $this->hasMany(EvaluationAssignment::class);
    }

    public function homologationEvents(): HasMany
    {
        return $this->hasMany(SubmissionHomologationEvent::class)->orderBy('id');
    }
}
