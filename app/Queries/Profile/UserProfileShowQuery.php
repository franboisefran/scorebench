<?php

declare(strict_types=1);

namespace App\Queries\Profile;

use App\Enums\ChallengeStatus;
use App\Enums\HomologationStatus;
use App\Enums\UserRole;
use App\Models\Challenge;
use App\Models\Submission;
use App\Models\User;
use DateTimeInterface;
use Illuminate\Database\Eloquent\Builder;

class UserProfileShowQuery
{
    private const MAX_ITEMS = 12;

    /**
     * @return array<string, mixed>
     */
    public function execute(User $target, ?User $viewer): array
    {
        $target->loadMissing('profile');
        $profile = $target->profile;

        $isOwner = $viewer !== null && $viewer->is($target);
        $isAdminViewer = $viewer !== null && $viewer->isAdmin();
        $canSeePrivate = $isOwner || $isAdminViewer;

        $hasAvatar = $profile?->hasAvatar() ?? false;

        $payload = [
            'user' => [
                'id' => $target->id,
                'name' => $target->name,
                'email' => $canSeePrivate ? $target->email : null,
                'role' => $target->role->value,
                'role_label' => $this->roleLabel($target->role),
                'member_since' => $target->created_at?->toISOString(),
                'is_public' => $target->hasPublicProfile(),
                'has_avatar' => $hasAvatar,
                'avatar_url' => $hasAvatar
                    ? route('user-profile.avatar', [
                        'user' => $target->id,
                        'v' => $profile?->updated_at?->timestamp,
                    ])
                    : null,
            ],
            'profile' => [
                'headline' => $profile?->headline,
                'bio' => $profile?->bio,
                'location' => $profile?->location,
                'github_url' => $profile?->github_url,
                'linkedin_url' => $profile?->linkedin_url,
                'portfolio_url' => $profile?->portfolio_url,
                'skills' => array_values($profile?->skills ?? []),
                'specialties' => $target->hasPublicProfile()
                    ? array_values($profile?->specialties ?? [])
                    : [],
                'is_available_for_review' => $target->isEvaluator()
                    ? ($profile?->is_available_for_review ?? true)
                    : null,
            ],
            'viewer' => [
                'is_owner' => $isOwner,
                'can_edit' => $isOwner,
                'can_manage_users' => $isAdminViewer,
                'hidden_blind_submissions_count' => 0,
            ],
            'admin_data' => null,
            'evaluator_data' => null,
            'candidate_data' => null,
        ];

        if ($target->isAdmin()) {
            $payload['admin_data'] = $this->buildAdminData($target, $canSeePrivate);
        } elseif ($target->isEvaluator()) {
            $payload['evaluator_data'] = $this->buildEvaluatorData($target, $canSeePrivate);
        } else {
            $hideBlind = $viewer !== null && $viewer->isEvaluator();
            $candidateResult = $this->buildCandidateData($target, $canSeePrivate, $hideBlind);

            $payload['candidate_data'] = $candidateResult['data'];
            $payload['viewer']['hidden_blind_submissions_count'] = $candidateResult['hidden_blind_submissions_count'];
        }

        return $payload;
    }

    /**
     * @return array<string, mixed>
     */
    private function buildAdminData(User $target, bool $canSeePrivate): array
    {
        $baseQuery = $target->createdChallenges();

        if (! $canSeePrivate) {
            $baseQuery->where('status', '!=', 'draft');
        }

        $challenges = (clone $baseQuery)
            ->latest('id')
            ->limit(self::MAX_ITEMS)
            ->get()
            ->map(fn (Challenge $challenge): array => $this->mapChallengeSummary($challenge))
            ->values()
            ->all();

        return [
            'stats' => [
                'created_challenges_count' => (clone $baseQuery)->count(),
                'open_challenges_count' => (clone $baseQuery)
                    ->where('status', ChallengeStatus::OPEN->value)
                    ->count(),
                'evaluating_challenges_count' => (clone $baseQuery)
                    ->where('status', 'evaluating')
                    ->count(),
                'closed_challenges_count' => (clone $baseQuery)
                    ->where('status', ChallengeStatus::CLOSED->value)
                    ->count(),
            ],
            'created_challenges' => $challenges,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function buildEvaluatorData(User $target, bool $canSeePrivate): array
    {
        $assignedQuery = $target->assignedChallenges();

        if (! $canSeePrivate) {
            $assignedQuery->where('challenges.status', '!=', 'draft');
        }

        $assignmentsQuery = $target->evaluationAssignments()->whereHas('challenge');

        $assignedChallenges = (clone $assignedQuery)
            ->latest('challenges.id')
            ->limit(self::MAX_ITEMS)
            ->get()
            ->map(fn (Challenge $challenge): array => $this->mapChallengeSummary($challenge))
            ->values()
            ->all();

        return [
            'stats' => [
                'assigned_challenges_count' => (clone $assignedQuery)->count(),
                'completed_evaluations_count' => (clone $assignmentsQuery)
                    ->where('status', 'completed')
                    ->count(),
                'pending_evaluations_count' => $canSeePrivate
                    ? (clone $assignmentsQuery)->where('status', '!=', 'completed')->count()
                    : null,
            ],
            'assigned_challenges' => $assignedChallenges,
        ];
    }

    /**
     * @return array{data: array<string, mixed>, hidden_blind_submissions_count: int}
     */
    private function buildCandidateData(User $target, bool $canSeePrivate, bool $hideBlind): array
    {
        $applyBlindFilter = static function (Builder $query) use ($hideBlind): void {
            if (! $hideBlind) {
                return;
            }

            $query->where(static function (Builder $visibility): void {
                $visibility
                    ->where('blind_review', false)
                    ->orWhere('status', ChallengeStatus::CLOSED->value);
            });
        };

        $visibleSubmissionsQuery = $target->submissions()
            ->whereHas('challenge', $applyBlindFilter);

        $visibleEnrollmentsQuery = $target->enrolledChallenges()
            ->where(static function (Builder $query) use ($hideBlind): void {
                if (! $hideBlind) {
                    return;
                }

                $query
                    ->where('challenges.blind_review', false)
                    ->orWhere('challenges.status', ChallengeStatus::CLOSED->value);
            });

        $hiddenBlindSubmissionsCount = $hideBlind
            ? $target->submissions()
                ->whereHas('challenge', static function (Builder $query): void {
                    $query
                        ->where('blind_review', true)
                        ->where('status', '!=', ChallengeStatus::CLOSED->value);
                })
                ->count()
            : 0;

        $submissions = (clone $visibleSubmissionsQuery)
            ->with('challenge')
            ->latest('submitted_at')
            ->latest('id')
            ->limit(self::MAX_ITEMS)
            ->get()
            ->map(function (Submission $submission) use ($canSeePrivate): array {
                $challenge = $submission->challenge;

                return [
                    'id' => $submission->id,
                    'title' => $submission->title,
                    'tech_stack' => $submission->tech_stack,
                    'submitted_at' => $submission->submitted_at?->toISOString(),
                    'homologation_status' => $submission->homologation_status->value,
                    'homologation_status_label' => $this->homologationLabel($submission->homologation_status),
                    'challenge_title' => $challenge->title,
                    'challenge_slug' => $challenge->slug,
                    'challenge_status' => $challenge->status->value,
                    'challenge_status_label' => $this->challengeStatusLabel($challenge->status),
                    'can_open_submission' => $canSeePrivate,
                ];
            })
            ->values()
            ->all();

        $enrolledChallenges = (clone $visibleEnrollmentsQuery)
            ->orderByDesc('challenge_enrollments.enrolled_at')
            ->limit(self::MAX_ITEMS)
            ->get()
            ->map(function (Challenge $challenge): array {
                $enrolledAt = $challenge->pivot?->enrolled_at;
                $enrolledAtIso = $enrolledAt instanceof DateTimeInterface
                    ? $enrolledAt->format(DATE_ATOM)
                    : (is_string($enrolledAt) ? $enrolledAt : null);

                return [
                    ...$this->mapChallengeSummary($challenge),
                    'enrolled_at' => $enrolledAtIso,
                ];
            })
            ->values()
            ->all();

        return [
            'data' => [
                'stats' => [
                    'enrolled_challenges_count' => (clone $visibleEnrollmentsQuery)->count(),
                    'submissions_count' => (clone $visibleSubmissionsQuery)->count(),
                    'approved_submissions_count' => (clone $visibleSubmissionsQuery)
                        ->where('homologation_status', HomologationStatus::APPROVED->value)
                        ->count(),
                ],
                'submissions' => $submissions,
                'enrolled_challenges' => $enrolledChallenges,
            ],
            'hidden_blind_submissions_count' => $hiddenBlindSubmissionsCount,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function mapChallengeSummary(Challenge $challenge): array
    {
        return [
            'id' => $challenge->id,
            'title' => $challenge->title,
            'slug' => $challenge->slug,
            'track' => $challenge->track,
            'status' => $challenge->status->value,
            'status_label' => $this->challengeStatusLabel($challenge->status),
            'submission_deadline' => $challenge->submission_deadline?->toISOString(),
            'closed_at' => $challenge->closed_at?->toISOString(),
        ];
    }

    private function roleLabel(UserRole $role): string
    {
        return match ($role->value) {
            'admin' => 'Administrador',
            'evaluator' => 'Avaliador',
            default => 'Candidato',
        };
    }

    private function challengeStatusLabel(ChallengeStatus $status): string
    {
        return match ($status->value) {
            'draft' => 'Rascunho',
            'open' => 'Aberto',
            'evaluating' => 'Em avaliação',
            'closed' => 'Encerrado',
            default => $status->value,
        };
    }

    private function homologationLabel(HomologationStatus $status): string
    {
        return match ($status->value) {
            'approved' => 'Homologada',
            'rejected' => 'Indeferida',
            default => 'Pendente',
        };
    }
}
