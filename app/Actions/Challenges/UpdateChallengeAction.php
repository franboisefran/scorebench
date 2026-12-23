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
use App\Models\Challenge;
use App\Models\User;
use Carbon\CarbonInterface;
use Illuminate\Support\Facades\DB;

final readonly class UpdateChallengeAction
{
    public function __construct(
        private FormulaEngine $formulaEngine,
    ) {}

    /**
     * @param  list<CriterionInput>|null  $criteria
     * @param  list<string>|null  $allowedLanguages
     */
    public function execute(
        User $editor,
        Challenge $challenge,
        string $title,
        ?string $description = null,
        int $evaluatorsPerSubmission = 2,
        ?string $track = null,
        ?ChallengeDifficulty $difficulty = null,
        ?array $allowedLanguages = null,
        SubmissionFormat $submissionFormat = SubmissionFormat::BOTH,
        ?CarbonInterface $submissionDeadline = null,
        ?CarbonInterface $invitationDeadline = null,
        ?string $starterUrl = null,
        ?string $formula = null,
        ?array $criteria = null,
        ?string $briefingPath = null,
        ?string $briefingOriginalName = null,
        ?int $briefingSize = null,
        bool $removeBriefing = false,
        ?float $passingScore = null,
        ?bool $blindReview = null,
        ?float $divergenceThreshold = null,
        bool $updatePassingScore = false,
        bool $updateDivergenceThreshold = false,
    ): Challenge {
        if (! $editor->isAdmin()) {
            throw ChallengeException::onlyAdminCanCreateChallenge();
        }

        if ($challenge->status === ChallengeStatus::CLOSED) {
            throw ChallengeException::cannotEditClosedChallenge();
        }

        if ($evaluatorsPerSubmission < 1) {
            throw InvalidAllocationException::invalidEvaluatorsPerSubmission();
        }

        $canEditStructure = $challenge->status === ChallengeStatus::DRAFT;

        if ($canEditStructure && ($criteria !== null || $formula !== null)) {
            if ($criteria === null || $criteria === []) {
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

            $this->formulaEngine->validate((string) $formula, $criterionKeys);
        }

        return DB::transaction(function () use (
            $challenge,
            $title,
            $description,
            $track,
            $difficulty,
            $allowedLanguages,
            $submissionFormat,
            $submissionDeadline,
            $invitationDeadline,
            $starterUrl,
            $evaluatorsPerSubmission,
            $canEditStructure,
            $formula,
            $criteria,
            $briefingPath,
            $briefingOriginalName,
            $briefingSize,
            $removeBriefing,
            $passingScore,
            $blindReview,
            $divergenceThreshold,
            $updatePassingScore,
            $updateDivergenceThreshold,
        ): Challenge {
            $attributes = [
                'title' => $title,
                'description' => $description,
                'track' => $track,
                'difficulty' => $difficulty,
                'allowed_languages' => $allowedLanguages ?: null,
                'submission_format' => $submissionFormat,
                'submission_deadline' => $submissionDeadline,
                'invitation_deadline' => $invitationDeadline,
                'starter_url' => $starterUrl,
                'evaluators_per_submission' => $evaluatorsPerSubmission,
            ];

            if ($updateDivergenceThreshold) {
                $attributes['divergence_threshold'] = $divergenceThreshold;
            }

            if ($canEditStructure) {
                if ($formula !== null) {
                    $attributes['formula'] = $formula;
                }

                if ($updatePassingScore) {
                    $attributes['passing_score'] = $passingScore;
                }

                if ($blindReview !== null) {
                    $attributes['blind_review'] = $blindReview;
                }
            }

            if ($briefingPath !== null) {
                $attributes['briefing_path'] = $briefingPath;
                $attributes['briefing_original_name'] = $briefingOriginalName;
                $attributes['briefing_size'] = $briefingSize;
            } elseif ($removeBriefing) {
                $attributes['briefing_path'] = null;
                $attributes['briefing_original_name'] = null;
                $attributes['briefing_size'] = null;
            }

            $challenge->update($attributes);

            if ($canEditStructure && $criteria !== null) {
                $challenge->criteria()->delete();

                foreach ($criteria as $index => $criterion) {
                    $challenge->criteria()->create([
                        'name' => $criterion->name,
                        'key' => $criterion->key,
                        'min_score' => $criterion->minScore,
                        'max_score' => $criterion->maxScore,
                        'sort_order' => $criterion->sortOrder > 0 ? $criterion->sortOrder : $index + 1,
                    ]);
                }
            }

            return $challenge->fresh(['criteria', 'evaluators']);
        });
    }
}
