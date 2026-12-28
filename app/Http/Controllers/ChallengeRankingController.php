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
        $isBlind = $challenge->isBlindFor($user);
        $isAdmin = $user !== null && $user->isAdmin();
        $showDivergence = $isAdmin && $challenge->divergence_threshold !== null;

        $submissionsById = $challenge->submissions()
            ->with('candidate:id,name')
            ->get([
                'id',
                'challenge_id',
                'candidate_id',
                'title',
                'repository_url',
                'submitted_at',
                'homologation_status',
            ])
            ->each(static fn ($submission) => $submission->setRelation('challenge', $challenge))
            ->keyBy('id');

        $rankingRows = array_map(
            static function (RankedSubmission $item) use ($submissionsById, $user, $isBlind, $showDivergence): array {
                $submission = $submissionsById->get($item->submissionId);
                $canDownloadCertificate = $submission !== null
                    && ! $submission->isRejected()
                    && $user !== null
                    && $user->can('downloadCertificate', $submission);

                return [
                    'position' => $item->position,
                    'submission_id' => $item->submissionId,
                    'submission_title' => $submission?->title,
                    'repository_url' => $isBlind ? null : $submission?->repository_url,
                    'candidate_name' => $submission === null
                        ? null
                        : ($isBlind ? $submission->maskedCandidateLabel() : $submission->candidate?->name),
                    'final_score' => $item->finalScore,
                    'completed_evaluations_count' => $item->completedEvaluationsCount,
                    'criterion_averages' => $item->criterionAverages,
                    'submitted_at' => $item->submittedAt->format(DATE_ATOM),
                    'passed' => $item->passed,
                    'score_spread' => $showDivergence ? $item->scoreSpread : null,
                    'has_divergence' => $showDivergence ? $item->hasDivergence : false,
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
                'passing_score' => $challenge->passing_score,
                'blind_review' => $challenge->blind_review,
                'is_blind' => $isBlind,
                'divergence_threshold' => $isAdmin ? $challenge->divergence_threshold : null,
                'show_divergence' => $showDivergence,
                'status' => $challenge->status->value,
                'status_label' => $challenge->status->label(),
                'pdf_url' => route('challenges.ranking.pdf', $challenge),
                'csv_url' => $isAdmin ? route('challenges.ranking.csv', $challenge) : null,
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
