<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Enums\AssignmentStatus;
use App\Enums\ChallengeStatus;
use App\Enums\HomologationAppealStatus;
use App\Enums\HomologationStatus;
use App\Enums\InvitationStatus;
use App\Enums\UserRole;
use App\Models\Challenge;
use App\Models\EvaluationAssignment;
use App\Models\EvaluatorInvitation;
use App\Models\Submission;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function __invoke(Request $request): Response
    {
        $user = $request->user();

        if ($user->isAdmin()) {
            return $this->renderAdminDashboard();
        }

        if ($user->isEvaluator()) {
            return $this->renderEvaluatorDashboard($user);
        }

        return $this->renderCandidateDashboard($user->id);
    }

    private function renderAdminDashboard(): Response
    {
        $challenges = Challenge::query()
            ->withCount(['submissions', 'evaluators'])
            ->latest('id')
            ->limit(5)
            ->get()
            ->map(static fn (Challenge $challenge): array => [
                'id' => $challenge->id,
                'title' => $challenge->title,
                'slug' => $challenge->slug,
                'status' => $challenge->status->value,
                'status_label' => $challenge->status->label(),
                'submissions_count' => $challenge->submissions_count,
                'evaluators_count' => $challenge->evaluators_count,
            ]);

        $pendingAssignments = EvaluationAssignment::query()
            ->where('status', AssignmentStatus::PENDING->value)
            ->with([
                'challenge:id,title,slug,status',
                'submission:id,title,candidate_id',
                'submission.candidate:id,name',
                'evaluator:id,name',
            ])
            ->oldest('id')
            ->limit(5)
            ->get()
            ->map(static fn (EvaluationAssignment $assignment): array => [
                'id' => $assignment->id,
                'challenge_title' => $assignment->challenge->title,
                'challenge_slug' => $assignment->challenge->slug,
                'submission_title' => $assignment->submission->title,
                'candidate_name' => $assignment->submission->candidate->name,
                'evaluator_name' => $assignment->evaluator->name,
            ]);

        return Inertia::render('dashboard', [
            'role' => UserRole::ADMIN->value,
            'stats' => [
                'total_challenges' => Challenge::count(),
                'open_challenges' => Challenge::where('status', ChallengeStatus::OPEN->value)->count(),
                'evaluating_challenges' => Challenge::where('status', ChallengeStatus::EVALUATING->value)->count(),
                'pending_evaluations' => EvaluationAssignment::where('status', AssignmentStatus::PENDING->value)->count(),
            ],
            'recentChallenges' => $challenges,
            'pendingAssignments' => $pendingAssignments,
            'pendingInvitations' => [],
            'mySubmissions' => [],
            'actionableAppeals' => [],
        ]);
    }

    private function renderEvaluatorDashboard(User $evaluator): Response
    {
        $evaluatorId = $evaluator->id;

        $linkedChallengesQuery = Challenge::query()
            ->whereHas('evaluators', static fn ($query) => $query->whereKey($evaluatorId));

        $challenges = (clone $linkedChallengesQuery)
            ->withCount(['submissions', 'evaluators'])
            ->latest('id')
            ->limit(5)
            ->get()
            ->map(static fn (Challenge $challenge): array => [
                'id' => $challenge->id,
                'title' => $challenge->title,
                'slug' => $challenge->slug,
                'status' => $challenge->status->value,
                'status_label' => $challenge->status->label(),
                'submissions_count' => $challenge->submissions_count,
                'evaluators_count' => $challenge->evaluators_count,
            ]);

        $pendingAssignmentsQuery = EvaluationAssignment::query()
            ->where('evaluator_id', $evaluatorId)
            ->where('status', AssignmentStatus::PENDING->value);

        $pendingAssignments = (clone $pendingAssignmentsQuery)
            ->with([
                'challenge:id,title,slug,status,blind_review',
                'submission:id,title,candidate_id',
                'submission.candidate:id,name',
                'evaluator:id,name',
            ])
            ->oldest('id')
            ->limit(5)
            ->get()
            ->map(static fn (EvaluationAssignment $assignment): array => [
                'id' => $assignment->id,
                'challenge_title' => $assignment->challenge->title,
                'challenge_slug' => $assignment->challenge->slug,
                'submission_title' => $assignment->submission->title,
                'candidate_name' => $assignment->challenge->isBlindFor($evaluator)
                    ? $assignment->submission->maskedCandidateLabel()
                    : $assignment->submission->candidate->name,
                'evaluator_name' => $assignment->evaluator->name,
            ]);

        $pendingInvitationsQuery = EvaluatorInvitation::query()
            ->whereRaw('LOWER(email) = ?', [Str::lower($evaluator->email)])
            ->where('status', InvitationStatus::PENDING->value)
            ->where('expires_at', '>', now())
            ->whereHas('challenge', static fn ($q) => $q->where('status', '!=', ChallengeStatus::CLOSED->value));

        $pendingInvitations = (clone $pendingInvitationsQuery)
            ->with(['challenge:id,title,slug,description,track,status', 'inviter:id,name'])
            ->latest('id')
            ->limit(5)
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

        return Inertia::render('dashboard', [
            'role' => UserRole::EVALUATOR->value,
            'stats' => [
                'pending_invitations' => (clone $pendingInvitationsQuery)->count(),
                'linked_challenges' => (clone $linkedChallengesQuery)->count(),
                'pending_evaluations' => (clone $pendingAssignmentsQuery)->count(),
                'completed_evaluations' => EvaluationAssignment::query()
                    ->where('evaluator_id', $evaluatorId)
                    ->where('status', AssignmentStatus::COMPLETED->value)
                    ->count(),
            ],
            'recentChallenges' => $challenges,
            'pendingAssignments' => $pendingAssignments,
            'pendingInvitations' => $pendingInvitations,
            'mySubmissions' => [],
            'actionableAppeals' => [],
        ]);
    }

    private function renderCandidateDashboard(int $candidateId): Response
    {
        $visibleChallengesQuery = Challenge::query()
            ->where('status', '!=', ChallengeStatus::DRAFT->value);

        $challengesModels = (clone $visibleChallengesQuery)
            ->withCount('submissions')
            ->latest('id')
            ->limit(5)
            ->get();

        $candidateSubmissionsByChallenge = Submission::query()
            ->where('candidate_id', $candidateId)
            ->whereIn('challenge_id', $challengesModels->pluck('id'))
            ->get()
            ->keyBy('challenge_id');

        $challenges = $challengesModels->map(static function (Challenge $challenge) use ($candidateSubmissionsByChallenge): array {
            /** @var ?Submission $submission */
            $submission = $candidateSubmissionsByChallenge->get($challenge->id);
            $submission?->setRelation('challenge', $challenge);

            return [
                'id' => $challenge->id,
                'title' => $challenge->title,
                'slug' => $challenge->slug,
                'status' => $challenge->status->value,
                'status_label' => $challenge->status->label(),
                'submissions_count' => $challenge->submissions_count,
                'has_submitted' => $submission !== null,
                'my_submission_id' => $submission?->id,
                'my_homologation_status' => $submission?->homologation_status->value,
                'my_homologation_status_label' => $submission?->homologation_status->label(),
                'my_appeal_status' => $submission?->appealStatus()->value,
                'my_appeal_status_label' => $submission?->appealStatus()->label(),
                'can_submit_appeal' => $submission?->canSubmitAppeal() ?? false,
            ];
        });

        $mySubmissions = Submission::query()
            ->where('candidate_id', $candidateId)
            ->with('challenge:id,title,slug,status')
            ->latest('submitted_at')
            ->limit(5)
            ->get()
            ->map(static fn (Submission $submission): array => [
                'id' => $submission->id,
                'title' => $submission->title,
                'submitted_at' => $submission->submitted_at->toIso8601String(),
                'challenge_title' => $submission->challenge->title,
                'challenge_slug' => $submission->challenge->slug,
                'challenge_status' => $submission->challenge->status->value,
                'challenge_status_label' => $submission->challenge->status->label(),
                'homologation_status' => $submission->homologation_status->value,
                'homologation_status_label' => $submission->homologation_status->label(),
                'homologation_notes' => $submission->homologation_notes,
                'appeal_status' => $submission->appealStatus()->value,
                'appeal_status_label' => $submission->appealStatus()->label(),
                'allow_resubmission' => $submission->homologation_allow_resubmission,
                'appeal_deadline' => $submission->homologation_appeal_deadline?->toIso8601String(),
                'can_submit_appeal' => $submission->canSubmitAppeal(),
                'is_definitively_rejected' => $submission->isDefinitivelyRejected(),
            ]);

        $actionableAppeals = Submission::query()
            ->where('candidate_id', $candidateId)
            ->where('homologation_status', HomologationStatus::REJECTED->value)
            ->where('homologation_appeal_allowed', true)
            ->where('homologation_appeal_status', HomologationAppealStatus::NONE->value)
            ->whereHas('challenge', static fn ($q) => $q->where('status', ChallengeStatus::OPEN->value))
            ->with('challenge:id,title,slug,status')
            ->orderBy('homologation_appeal_deadline')
            ->get()
            ->filter(static fn (Submission $submission): bool => $submission->canSubmitAppeal())
            ->map(static fn (Submission $submission): array => [
                'submission_id' => $submission->id,
                'submission_title' => $submission->title,
                'challenge_title' => $submission->challenge->title,
                'challenge_slug' => $submission->challenge->slug,
                'homologation_notes' => $submission->homologation_notes,
                'allow_resubmission' => $submission->homologation_allow_resubmission,
                'appeal_deadline' => $submission->homologation_appeal_deadline?->toIso8601String(),
            ])
            ->values()
            ->all();

        return Inertia::render('dashboard', [
            'role' => UserRole::CANDIDATE->value,
            'stats' => [
                'open_challenges' => Challenge::where('status', ChallengeStatus::OPEN->value)->count(),
                'my_submissions' => Submission::where('candidate_id', $candidateId)->count(),
                'closed_challenges' => Challenge::where('status', ChallengeStatus::CLOSED->value)->count(),
            ],
            'recentChallenges' => $challenges,
            'pendingAssignments' => [],
            'pendingInvitations' => [],
            'mySubmissions' => $mySubmissions,
            'actionableAppeals' => $actionableAppeals,
        ]);
    }
}
