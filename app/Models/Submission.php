<?php

declare(strict_types=1);

namespace App\Models;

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

    public function assignments(): HasMany
    {
        return $this->hasMany(EvaluationAssignment::class);
    }
}
