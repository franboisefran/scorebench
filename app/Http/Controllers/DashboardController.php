<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Enums\AssignmentStatus;
use App\Enums\ChallengeStatus;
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
        ]);
    }

    private function renderCandidateDashboard(int $candidateId): Response
    {
        $visibleChallengesQuery = Challenge::query()
            ->where('status', '!=', ChallengeStatus::DRAFT->value);

        $challenges = (clone $visibleChallengesQuery)
            ->withCount('submissions')
            ->withExists([
                'submissions as has_submitted' => static fn ($query) => $query->where('candidate_id', $candidateId),
            ])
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
                'has_submitted' => (bool) $challenge->has_submitted,
            ]);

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
            ]);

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
        ]);
    }
}
