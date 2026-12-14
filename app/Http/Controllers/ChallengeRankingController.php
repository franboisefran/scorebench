<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Actions\Evaluation\GetChallengeRankingAction;
use App\Domain\Evaluation\Data\RankedSubmission;
use App\Models\Challenge;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class ChallengeRankingController extends Controller
{
    public function __invoke(
        Request $request,
        Challenge $challenge,
        GetChallengeRankingAction $getRanking,
    ): Response {
        Gate::authorize('viewRanking', $challenge);

        $challenge->load('criteria');
        $ranked = $getRanking->execute($challenge);
        $user = $request->user();

        $submissionsById = $challenge->submissions()
            ->with('candidate:id,name')
            ->get(['id', 'challenge_id', 'candidate_id', 'title', 'repository_url', 'submitted_at'])
            ->each(static fn ($submission) => $submission->setRelation('challenge', $challenge))
            ->keyBy('id');

        $rankingRows = array_map(
            static function (RankedSubmission $item) use ($submissionsById, $user): array {
                $submission = $submissionsById->get($item->submissionId);
                $canDownloadCertificate = $submission !== null
                    && $user !== null
                    && $user->can('downloadCertificate', $submission);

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
                    'certificate_url' => $canDownloadCertificate
                        ? route('submissions.certificate', $submission)
                        : null,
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
