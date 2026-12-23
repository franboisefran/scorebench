<?php

declare(strict_types=1);

namespace App\Domain\Evaluation\Services;

use App\Domain\Evaluation\Data\CompletedEvaluation;
use App\Domain\Evaluation\Data\RankedSubmission;
use App\Domain\Evaluation\Data\RankingSubmission;

final class RankingCalculator
{
    private const int PRECISION = 4;

    /**
     * @param  list<RankingSubmission>  $submissions
     * @param  list<string>  $orderedCriterionKeys
     * @return list<RankedSubmission>
     */
    public function calculate(
        array $submissions,
        array $orderedCriterionKeys,
        ?float $passingScore = null,
        ?float $divergenceThreshold = null,
    ): array {
        if ($submissions === []) {
            return [];
        }

        $entries = [];

        foreach ($submissions as $submission) {
            $evaluations = $submission->completedEvaluations;
            $count = count($evaluations);

            if ($count === 0) {
                $entries[] = [
                    'submission' => $submission,
                    'finalScore' => null,
                    'completedEvaluationsCount' => 0,
                    'criterionAverages' => [],
                    'scoreSpread' => 0.0,
                    'hasDivergence' => false,
                ];

                continue;
            }

            $computedScores = array_map(
                static fn (CompletedEvaluation $evaluation): float => $evaluation->computedScore,
                $evaluations,
            );

            $totalScore = array_sum($computedScores);
            $scoreSpread = $count >= 2
                ? round(max($computedScores) - min($computedScores), self::PRECISION)
                : 0.0;

            $hasDivergence = $divergenceThreshold !== null
                && $count >= 2
                && $scoreSpread >= $divergenceThreshold;

            $criterionAverages = [];

            foreach ($orderedCriterionKeys as $key) {
                $values = [];

                foreach ($evaluations as $evaluation) {
                    if (array_key_exists($key, $evaluation->criterionScores)) {
                        $values[] = $evaluation->criterionScores[$key];
                    }
                }

                $criterionAverages[$key] = $values === []
                    ? 0.0
                    : round(array_sum($values) / count($values), self::PRECISION);
            }

            $entries[] = [
                'submission' => $submission,
                'finalScore' => round($totalScore / $count, self::PRECISION),
                'completedEvaluationsCount' => $count,
                'criterionAverages' => $criterionAverages,
                'scoreSpread' => $scoreSpread,
                'hasDivergence' => $hasDivergence,
            ];
        }

        usort(
            $entries,
            static function (array $a, array $b) use ($orderedCriterionKeys): int {
                if ($a['finalScore'] === null && $b['finalScore'] === null) {
                    return ($a['submission']->submittedAt <=> $b['submission']->submittedAt)
                        ?: ($a['submission']->submissionId <=> $b['submission']->submissionId);
                }

                if ($a['finalScore'] === null) {
                    return 1;
                }

                if ($b['finalScore'] === null) {
                    return -1;
                }

                $scoreComparison = $b['finalScore'] <=> $a['finalScore'];

                if ($scoreComparison !== 0) {
                    return $scoreComparison;
                }

                foreach ($orderedCriterionKeys as $key) {
                    $criterionComparison = ($b['criterionAverages'][$key] ?? 0.0) <=> ($a['criterionAverages'][$key] ?? 0.0);

                    if ($criterionComparison !== 0) {
                        return $criterionComparison;
                    }
                }

                return ($a['submission']->submittedAt <=> $b['submission']->submittedAt)
                    ?: ($a['submission']->submissionId <=> $b['submission']->submissionId);
            },
        );

        $ranked = [];
        $position = 1;

        foreach ($entries as $entry) {
            $isEvaluated = $entry['finalScore'] !== null;
            $passed = $isEvaluated && $passingScore !== null
                ? $entry['finalScore'] >= $passingScore
                : null;

            $ranked[] = new RankedSubmission(
                submissionId: $entry['submission']->submissionId,
                position: $isEvaluated ? $position++ : null,
                finalScore: $entry['finalScore'],
                completedEvaluationsCount: $entry['completedEvaluationsCount'],
                criterionAverages: $entry['criterionAverages'],
                submittedAt: $entry['submission']->submittedAt,
                passed: $passed,
                scoreSpread: $entry['scoreSpread'],
                hasDivergence: $entry['hasDivergence'],
            );
        }

        return $ranked;
    }
}
