<?php

declare(strict_types=1);

namespace App\Actions\Evaluation;

use App\Domain\Evaluation\Data\CompletedEvaluation;
use App\Domain\Evaluation\Data\RankedSubmission;
use App\Domain\Evaluation\Data\RankingSubmission;
use App\Domain\Evaluation\Services\RankingCalculator;
use App\Enums\AssignmentStatus;
use App\Enums\HomologationStatus;
use App\Models\Challenge;

final readonly class GetChallengeRankingAction
{
    public function __construct(
        private RankingCalculator $calculator,
    ) {}

    /**
     * @return list<RankedSubmission>
     */
    public function execute(Challenge $challenge): array
    {
        $criteria = $challenge->criteria()->get();
        $orderedCriterionKeys = $criteria->pluck('key')->values()->all();

        $submissions = $challenge->submissions()
            ->where('homologation_status', '!=', HomologationStatus::REJECTED->value)
            ->with([
                'assignments' => static fn ($query) => $query
                    ->where('status', AssignmentStatus::COMPLETED->value)
                    ->whereNotNull('computed_score')
                    ->with('scores.criterion:id,key'),
            ])
            ->get();

        $rankingSubmissions = $submissions
            ->map(static function ($submission): RankingSubmission {
                $completedEvaluations = $submission->assignments
                    ->map(static function ($assignment): CompletedEvaluation {
                        $criterionScores = [];

                        foreach ($assignment->scores as $score) {
                            if ($score->criterion !== null) {
                                $criterionScores[$score->criterion->key] = $score->score;
                            }
                        }

                        return new CompletedEvaluation(
                            computedScore: (float) $assignment->computed_score,
                            criterionScores: $criterionScores,
                        );
                    })
                    ->values()
                    ->all();

                return new RankingSubmission(
                    submissionId: $submission->id,
                    submittedAt: $submission->submitted_at->toDateTimeImmutable(),
                    completedEvaluations: $completedEvaluations,
                );
            })
            ->values()
            ->all();

        return $this->calculator->calculate(
            submissions: $rankingSubmissions,
            orderedCriterionKeys: $orderedCriterionKeys,
            passingScore: $challenge->passing_score,
            divergenceThreshold: $challenge->divergence_threshold,
        );
    }
}
