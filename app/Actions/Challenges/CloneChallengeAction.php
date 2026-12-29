<?php

declare(strict_types=1);

namespace App\Actions\Challenges;

use App\Domain\Evaluation\Exceptions\ChallengeException;
use App\Enums\ChallengeAuditEvent;
use App\Enums\ChallengeStatus;
use App\Enums\SubmissionFormat;
use App\Models\Challenge;
use App\Models\User;
use App\Support\ChallengeAuditLogger;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

final readonly class CloneChallengeAction
{
    public function __construct(
        private ChallengeAuditLogger $auditLogger = new ChallengeAuditLogger,
    ) {}

    public function execute(User $actor, Challenge $source): Challenge
    {
        if (! $actor->isAdmin()) {
            throw ChallengeException::onlyAdminCanCreateChallenge();
        }

        $source = $source->fresh(['criteria']) ?? $source->loadMissing('criteria');

        return DB::transaction(function () use ($actor, $source): Challenge {
            $newTitle = "{$source->title} (Cópia)";

            $clone = Challenge::create([
                'created_by' => $actor->id,
                'title' => $newTitle,
                'slug' => $this->generateUniqueSlug($newTitle),
                'description' => $source->description,
                'track' => $source->track,
                'difficulty' => $source->difficulty,
                'allowed_languages' => $source->allowed_languages,
                'submission_format' => $source->submission_format ?? SubmissionFormat::BOTH,
                'submission_deadline' => null,
                'invitation_deadline' => null,
                'starter_url' => $source->starter_url,
                'briefing_path' => null,
                'briefing_original_name' => null,
                'briefing_size' => null,
                'formula' => $source->formula,
                'passing_score' => $source->passing_score,
                'blind_review' => (bool) $source->blind_review,
                'divergence_threshold' => $source->divergence_threshold,
                'evaluators_per_submission' => $source->evaluators_per_submission,
                'status' => ChallengeStatus::DRAFT,
                'closed_at' => null,
            ]);

            foreach ($source->criteria as $criterion) {
                $clone->criteria()->create([
                    'name' => $criterion->name,
                    'key' => $criterion->key,
                    'min_score' => $criterion->min_score,
                    'max_score' => $criterion->max_score,
                    'sort_order' => $criterion->sort_order,
                ]);
            }

            $this->auditLogger->log(
                challenge: $clone,
                event: ChallengeAuditEvent::CHALLENGE_CLONED,
                summary: "Desafio clonado a partir de \"{$source->title}\"",
                actor: $actor,
                metadata: [
                    'source_challenge_id' => $source->id,
                    'source_challenge_slug' => $source->slug,
                ],
            );

            return $clone->fresh(['criteria']);
        });
    }

    private function generateUniqueSlug(string $title): string
    {
        $base = Str::slug($title) ?: 'challenge';
        $slug = $base;
        $suffix = 2;

        while (Challenge::where('slug', $slug)->exists()) {
            $slug = "{$base}-{$suffix}";
            $suffix++;
        }

        return $slug;
    }
}
