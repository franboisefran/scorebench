<?php

declare(strict_types=1);

namespace App\Actions\Challenges;

use App\Domain\Evaluation\Data\CriterionInput;
use App\Domain\Evaluation\Exceptions\ChallengeException;
use App\Domain\Evaluation\Exceptions\InvalidAllocationException;
use App\Domain\Evaluation\Services\FormulaEngine;
use App\Enums\ChallengeDifficulty;
use App\Enums\ChallengeStatus;
use App\Enums\SubmissionFormat;
use App\Enums\UserRole;
use App\Models\Challenge;
use App\Models\User;
use Carbon\CarbonInterface;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

final readonly class CreateChallengeAction
{
    public function __construct(
        private FormulaEngine $formulaEngine,
    ) {}

    /**
     * @param  list<CriterionInput>  $criteria
     * @param  list<int>  $evaluatorIds
     * @param  list<string>|null  $allowedLanguages
     */
    public function execute(
        User $creator,
        string $title,
        string $formula,
        array $criteria,
        ?string $description = null,
        int $evaluatorsPerSubmission = 2,
        ChallengeStatus $status = ChallengeStatus::DRAFT,
        array $evaluatorIds = [],
        ?string $track = null,
        ?ChallengeDifficulty $difficulty = null,
        ?array $allowedLanguages = null,
        SubmissionFormat $submissionFormat = SubmissionFormat::BOTH,
        ?CarbonInterface $submissionDeadline = null,
        ?string $starterUrl = null,
        ?string $briefingPath = null,
        ?string $briefingOriginalName = null,
        ?int $briefingSize = null,
    ): Challenge {
        if (! $creator->isAdmin()) {
            throw ChallengeException::onlyAdminCanCreateChallenge();
        }

        if ($evaluatorsPerSubmission < 1) {
            throw InvalidAllocationException::invalidEvaluatorsPerSubmission();
        }

        if ($criteria === []) {
            throw ChallengeException::emptyCriteria();
        }

        $criterionKeys = [];

        foreach ($criteria as $criterion) {
            if (! preg_match('/^[a-zA-Z_][a-zA-Z0-9_]*$/', $criterion->key)) {
                throw ChallengeException::invalidCriterionKey($criterion->key);
            }

            if (in_array($criterion->key, $criterionKeys, true)) {
                throw ChallengeException::duplicateCriterionKey($criterion->key);
            }

            if ($criterion->minScore >= $criterion->maxScore) {
                throw ChallengeException::invalidCriterionRange($criterion->key);
            }

            $criterionKeys[] = $criterion->key;
        }

        $this->formulaEngine->validate($formula, $criterionKeys);

        $uniqueEvaluatorIds = array_values(array_unique($evaluatorIds));

        if ($uniqueEvaluatorIds !== []) {
            $validCount = User::whereIn('id', $uniqueEvaluatorIds)
                ->where('role', UserRole::EVALUATOR->value)
                ->count();

            if ($validCount !== count($uniqueEvaluatorIds)) {
                throw ChallengeException::invalidEvaluators();
            }
        }

        return DB::transaction(function () use (
            $creator,
            $title,
            $description,
            $track,
            $difficulty,
            $allowedLanguages,
            $submissionFormat,
            $submissionDeadline,
            $starterUrl,
            $briefingPath,
            $briefingOriginalName,
            $briefingSize,
            $formula,
            $evaluatorsPerSubmission,
            $status,
            $criteria,
            $uniqueEvaluatorIds,
        ): Challenge {
            $challenge = Challenge::create([
                'created_by' => $creator->id,
                'title' => $title,
                'slug' => $this->generateUniqueSlug($title),
                'description' => $description,
                'track' => $track,
                'difficulty' => $difficulty,
                'allowed_languages' => $allowedLanguages ?: null,
                'submission_format' => $submissionFormat,
                'submission_deadline' => $submissionDeadline,
                'starter_url' => $starterUrl,
                'briefing_path' => $briefingPath,
                'briefing_original_name' => $briefingOriginalName,
                'briefing_size' => $briefingSize,
                'formula' => $formula,
                'evaluators_per_submission' => $evaluatorsPerSubmission,
                'status' => $status,
            ]);

            foreach ($criteria as $index => $criterion) {
                $challenge->criteria()->create([
                    'name' => $criterion->name,
                    'key' => $criterion->key,
                    'min_score' => $criterion->minScore,
                    'max_score' => $criterion->maxScore,
                    'sort_order' => $criterion->sortOrder > 0 ? $criterion->sortOrder : $index + 1,
                ]);
            }

            if ($uniqueEvaluatorIds !== []) {
                $challenge->evaluators()->attach($uniqueEvaluatorIds);
            }

            return $challenge->fresh(['criteria', 'evaluators']);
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
