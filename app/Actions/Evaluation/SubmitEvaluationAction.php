<?php

declare(strict_types=1);

namespace App\Actions\Evaluation;

use App\Domain\Evaluation\Exceptions\EvaluationWorkflowException;
use App\Domain\Evaluation\Services\FormulaEngine;
use App\Enums\AssignmentStatus;
use App\Enums\ChallengeStatus;
use App\Models\Criterion;
use App\Models\EvaluationAssignment;
use App\Models\EvaluationScore;
use Illuminate\Support\Facades\DB;

final readonly class SubmitEvaluationAction
{
    public function __construct(
        private FormulaEngine $formulaEngine,
    ) {}

    /**
     * @param  array<string, float|int>  $scoresByCriterionKey
     * @param  array<string, ?string>  $commentsByCriterionKey
     */
    public function execute(
        EvaluationAssignment $assignment,
        array $scoresByCriterionKey,
        ?string $feedback = null,
        array $commentsByCriterionKey = [],
    ): EvaluationAssignment {
        $assignment->loadMissing('challenge.criteria');
        $challenge = $assignment->challenge;

        if ($assignment->status === AssignmentStatus::COMPLETED) {
            throw EvaluationWorkflowException::assignmentAlreadyCompleted();
        }

        if ($challenge->status !== ChallengeStatus::EVALUATING) {
            throw EvaluationWorkflowException::challengeNotAcceptingEvaluations($challenge->status);
        }

        /** @var array<string, Criterion> $criteriaByKey */
        $criteriaByKey = $challenge->criteria->keyBy('key')->all();

        foreach (array_keys($scoresByCriterionKey) as $key) {
            if (! array_key_exists($key, $criteriaByKey)) {
                throw EvaluationWorkflowException::unknownCriterionScore((string) $key);
            }
        }

        /** @var array<string, float> $normalizedScores */
        $normalizedScores = [];

        foreach ($criteriaByKey as $key => $criterion) {
            if (! array_key_exists($key, $scoresByCriterionKey)) {
                throw EvaluationWorkflowException::missingCriterionScore($key);
            }

            $value = (float) $scoresByCriterionKey[$key];

            if ($value < $criterion->min_score || $value > $criterion->max_score) {
                throw EvaluationWorkflowException::scoreOutOfRange($key, $criterion->min_score, $criterion->max_score);
            }

            $normalizedScores[$key] = $value;
        }

        $computedScore = round(
            $this->formulaEngine->evaluate($challenge->formula, $normalizedScores),
            4,
        );

        return DB::transaction(function () use (
            $assignment,
            $criteriaByKey,
            $normalizedScores,
            $commentsByCriterionKey,
            $computedScore,
            $feedback,
        ): EvaluationAssignment {
            foreach ($criteriaByKey as $key => $criterion) {
                EvaluationScore::create([
                    'assignment_id' => $assignment->id,
                    'criterion_id' => $criterion->id,
                    'score' => $normalizedScores[$key],
                    'comment' => $commentsByCriterionKey[$key] ?? null,
                ]);
            }

            $assignment->update([
                'status' => AssignmentStatus::COMPLETED,
                'computed_score' => $computedScore,
                'feedback' => $feedback,
                'completed_at' => now(),
            ]);

            return $assignment->fresh(['scores.criterion']);
        });
    }
}
