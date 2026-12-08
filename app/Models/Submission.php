<?php

declare(strict_types=1);

namespace App\Models;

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
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'archive_size' => 'integer',
            'submitted_at' => 'datetime',
        ];
    }

    public function hasArchive(): bool
    {
        return $this->archive_path !== null && $this->archive_path !== '';
    }

    public function challenge(): BelongsTo
    {
        return $this->belongsTo(Challenge::class);
    }

    public function candidate(): BelongsTo
    {
        return $this->belongsTo(User::class, 'candidate_id');
    }

    public function assignments(): HasMany
    {
        return $this->hasMany(EvaluationAssignment::class);
    }
}
