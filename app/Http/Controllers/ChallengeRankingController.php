<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Actions\Evaluation\GetChallengeRankingAction;
use App\Domain\Evaluation\Data\RankedSubmission;
use App\Models\Challenge;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class ChallengeRankingController extends Controller
{
    public function __invoke(
        Challenge $challenge,
        GetChallengeRankingAction $getRanking,
    ): Response {
        Gate::authorize('viewRanking', $challenge);

        $challenge->load('criteria');
        $ranked = $getRanking->execute($challenge);

        $submissionsById = $challenge->submissions()
            ->with('candidate:id,name')
            ->get(['id', 'candidate_id', 'title', 'repository_url', 'submitted_at'])
            ->keyBy('id');

        $rankingRows = array_map(
            static function (RankedSubmission $item) use ($submissionsById): array {
                $submission = $submissionsById->get($item->submissionId);

                return [
                    'position' => $item->position,
                    'submission_id' => $item->submissionId,
                    'submission_title' => $submission?->title,
                    'repository_url' => $submission?->repository_url,
                    'candidate_name' => $submission?->candidate?->name,
                    'final_score' => $item->finalScore,
                    'completed_evaluations_count' => $item->completedEvaluationsCount,
                    'criterion_averages' => $item->criterionAverages,
                    'submitted_at' => $item->submittedAt->format(DATE_ATOM),
                ];
            },
            $ranked,
        );

        return Inertia::render('challenges/ranking', [
            'challenge' => [
                'id' => $challenge->id,
                'title' => $challenge->title,
                'slug' => $challenge->slug,
                'formula' => $challenge->formula,
                'status' => $challenge->status->value,
                'status_label' => $challenge->status->label(),
                'criteria' => $challenge->criteria->map(static fn ($criterion): array => [
                    'id' => $criterion->id,
                    'name' => $criterion->name,
                    'key' => $criterion->key,
                    'sort_order' => $criterion->sort_order,
                ]),
            ],
            'ranking' => $rankingRows,
        ]);
    }
}
