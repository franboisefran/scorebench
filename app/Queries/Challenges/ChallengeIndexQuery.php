<?php

declare(strict_types=1);

namespace App\Queries\Challenges;

use App\Enums\ChallengeStatus;
use App\Enums\InvitationStatus;
use App\Enums\SubmissionFormat;
use App\Models\Challenge;
use App\Models\EvaluatorInvitation;
use App\Models\Submission;
use App\Models\User;
use Illuminate\Support\Str;

class ChallengeIndexQuery
{
    /**
     * @return array{
     *     challenges: array<int, array<string, mixed>>,
     *     pendingInvitations: array<int, array<string, mixed>>,
     *     canCreate: bool,
     * }
     */
    public function forUser(User $user): array
    {
        $query = Challenge::query()
            ->withCount(['criteria', 'submissions', 'evaluators', 'enrolledCandidates'])
            ->latest('id');

        if ($user->isEvaluator()) {
            $query->whereHas('evaluators', static fn ($q) => $q->whereKey($user->id));
        } elseif ($user->isCandidate()) {
            $query->where('status', '!=', ChallengeStatus::DRAFT->value);
        }

        $challengesModels = $query->get();
        $challengeIds = $challengesModels->pluck('id');

        $candidateSubmissionsByChallenge = $user->isCandidate()
            ? Submission::query()
                ->where('candidate_id', $user->id)
                ->whereIn('challenge_id', $challengeIds)
                ->get()
                ->keyBy('challenge_id')
            : collect();

        $enrolledChallengeIds = $user->isCandidate()
            ? $user->enrolledChallenges()
                ->whereIn('challenges.id', $challengeIds)
                ->pluck('challenges.id')
                ->flip()
            : collect();

        $challenges = $challengesModels
            ->map(static function (Challenge $challenge) use ($candidateSubmissionsByChallenge, $enrolledChallengeIds): array {
                /** @var ?Submission $mySubmission */
                $mySubmission = $candidateSubmissionsByChallenge->get($challenge->id);

                return [
                    'id' => $challenge->id,
                    'title' => $challenge->title,
                    'slug' => $challenge->slug,
                    'description' => $challenge->description,
                    'track' => $challenge->track,
                    'difficulty' => $challenge->difficulty?->value,
                    'difficulty_label' => $challenge->difficulty?->label(),
                    'allowed_languages' => $challenge->allowed_languages ?? [],
                    'submission_format' => ($challenge->submission_format ?? SubmissionFormat::BOTH)->value,
                    'submission_deadline' => $challenge->submission_deadline?->toIso8601String(),
                    'invitation_deadline' => $challenge->invitation_deadline?->toIso8601String(),
                    'has_briefing' => $challenge->hasBriefing(),
                    'blind_review' => $challenge->blind_review,
                    'passing_score' => $challenge->passing_score,
                    'status' => $challenge->status->value,
                    'status_label' => $challenge->status->label(),
                    'closed_at' => $challenge->closed_at?->toIso8601String(),
                    'evaluators_per_submission' => $challenge->evaluators_per_submission,
                    'criteria_count' => $challenge->criteria_count,
                    'submissions_count' => $challenge->submissions_count,
                    'evaluators_count' => $challenge->evaluators_count,
                    'enrolled_candidates_count' => $challenge->enrolled_candidates_count,
                    'is_enrolled' => $enrolledChallengeIds->has($challenge->id),
                    'created_at' => $challenge->created_at?->toIso8601String(),
                    'my_homologation_status' => $mySubmission?->homologation_status->value,
                    'my_homologation_status_label' => $mySubmission?->homologation_status->label(),
                    'my_appeal_status' => $mySubmission?->appealStatus()->value,
                    'my_appeal_status_label' => $mySubmission?->appealStatus()->label(),
                ];
            })
            ->values()
            ->all();

        return [
            'challenges' => $challenges,
            'pendingInvitations' => $user->isEvaluator() ? $this->pendingInvitationsFor($user) : [],
            'canCreate' => $user->can('create', Challenge::class),
        ];
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    private function pendingInvitationsFor(User $user): array
    {
        return EvaluatorInvitation::query()
            ->with(['challenge:id,title,slug,description,track,status', 'inviter:id,name'])
            ->whereRaw('LOWER(email) = ?', [Str::lower($user->email)])
            ->where('status', InvitationStatus::PENDING->value)
            ->where('expires_at', '>', now())
            ->whereHas('challenge', static fn ($q) => $q->where('status', '!=', ChallengeStatus::CLOSED->value))
            ->latest('id')
            ->get()
            ->map(static fn (EvaluatorInvitation $invitation): array => [
                'id' => $invitation->id,
                'expires_at' => $invitation->expires_at->toIso8601String(),
                'inviter_name' => $invitation->inviter->name,
                'challenge' => [
                    'id' => $invitation->challenge->id,
                    'title' => $invitation->challenge->title,
                    'slug' => $invitation->challenge->slug,
                    'description' => $invitation->challenge->description,
                    'track' => $invitation->challenge->track,
                    'status' => $invitation->challenge->status->value,
                    'status_label' => $invitation->challenge->status->label(),
                ],
            ])
            ->values()
            ->all();
    }
}
