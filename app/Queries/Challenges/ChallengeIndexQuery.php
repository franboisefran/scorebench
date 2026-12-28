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
use App\Support\PaginationPayload;
use Illuminate\Support\Str;

class ChallengeIndexQuery
{
    private const int PER_PAGE = 12;

    /**
     * @param  array{search?: mixed, status?: mixed, blind?: mixed}  $filters
     * @return array{
     *     challenges: array{data: list<array<string, mixed>>, meta: array<string, int|null>},
     *     statusCounts: array<string, int>,
     *     filters: array{search: string, status: string, blind: bool},
     *     pendingInvitations: array<int, array<string, mixed>>,
     *     canCreate: bool,
     * }
     */
    public function forUser(User $user, array $filters = []): array
    {
        $search = mb_substr(trim((string) ($filters['search'] ?? '')), 0, 100);
        $statusFilter = ChallengeStatus::tryFrom((string) ($filters['status'] ?? ''))?->value ?? 'all';
        if ($user->isCandidate() && $statusFilter === ChallengeStatus::DRAFT->value) {
            $statusFilter = 'all';
        }
        $blindOnly = filter_var($filters['blind'] ?? false, FILTER_VALIDATE_BOOLEAN);

        $baseScope = Challenge::query();

        if ($user->isEvaluator()) {
            $baseScope->whereHas('evaluators', static fn ($q) => $q->whereKey($user->id));
        } elseif ($user->isCandidate()) {
            $baseScope->where('status', '!=', ChallengeStatus::DRAFT->value);
        }

        $rawStatusCounts = (clone $baseScope)
            ->selectRaw('status, COUNT(*) as aggregate')
            ->groupBy('status')
            ->pluck('aggregate', 'status');

        $statusCounts = [
            'all' => (int) $rawStatusCounts->sum(),
            ChallengeStatus::OPEN->value => (int) ($rawStatusCounts[ChallengeStatus::OPEN->value] ?? 0),
            ChallengeStatus::EVALUATING->value => (int) ($rawStatusCounts[ChallengeStatus::EVALUATING->value] ?? 0),
            ChallengeStatus::DRAFT->value => (int) ($rawStatusCounts[ChallengeStatus::DRAFT->value] ?? 0),
            ChallengeStatus::CLOSED->value => (int) ($rawStatusCounts[ChallengeStatus::CLOSED->value] ?? 0),
        ];

        $query = (clone $baseScope)
            ->withCount(['criteria', 'submissions', 'evaluators', 'enrolledCandidates']);

        if ($statusFilter !== 'all') {
            $query->where('status', $statusFilter);
        }

        if ($blindOnly) {
            $query->where('blind_review', true);
        }

        if ($search !== '') {
            $pattern = "%{$search}%";
            $query->where(static function ($q) use ($pattern): void {
                $q->whereLike('title', $pattern, caseSensitive: false)
                    ->orWhereLike('slug', $pattern, caseSensitive: false)
                    ->orWhereLike('track', $pattern, caseSensitive: false)
                    ->orWhereLike('description', $pattern, caseSensitive: false);
            });
        }

        $paginator = $query
            ->latest('id')
            ->paginate(self::PER_PAGE)
            ->withQueryString();

        $challengeIds = $paginator->getCollection()->pluck('id');

        $candidateSubmissionsByChallenge = $user->isCandidate() && $challengeIds->isNotEmpty()
            ? Submission::query()
                ->where('candidate_id', $user->id)
                ->whereIn('challenge_id', $challengeIds)
                ->get()
                ->keyBy('challenge_id')
            : collect();

        $enrolledChallengeIds = $user->isCandidate() && $challengeIds->isNotEmpty()
            ? $user->enrolledChallenges()
                ->whereIn('challenges.id', $challengeIds)
                ->pluck('challenges.id')
                ->flip()
            : collect();

        $paginator->through(static function (Challenge $challenge) use ($candidateSubmissionsByChallenge, $enrolledChallengeIds): array {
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
        });

        return [
            'challenges' => PaginationPayload::from($paginator),
            'statusCounts' => $statusCounts,
            'filters' => [
                'search' => $search,
                'status' => $statusFilter,
                'blind' => $blindOnly,
            ],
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
