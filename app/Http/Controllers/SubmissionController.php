<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Actions\Challenges\SubmitChallengeEntryAction;
use App\Domain\Evaluation\Exceptions\ChallengeException;
use App\Enums\SubmissionFormat;
use App\Http\Requests\Submissions\StoreSubmissionRequest;
use App\Models\Challenge;
use App\Models\EvaluationAssignment;
use App\Models\Submission;
use App\Models\SubmissionHomologationEvent;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class SubmissionController extends Controller
{
    public function store(
        StoreSubmissionRequest $request,
        Challenge $challenge,
        SubmitChallengeEntryAction $submitEntry,
    ): RedirectResponse {
        $validated = $request->validated();

        $archivePath = null;
        $archiveOriginalName = null;
        $archiveSize = null;

        if ($request->hasFile('archive')) {
            $file = $request->file('archive');
            $archivePath = $file->store('submissions/archives');
            $archiveOriginalName = $file->getClientOriginalName();
            $archiveSize = $file->getSize() ?: null;
        }

        try {
            $submitEntry->execute(
                challenge: $challenge,
                candidate: $request->user(),
                title: (string) $validated['title'],
                repositoryUrl: $validated['repository_url'] ?? null,
                notes: $validated['notes'] ?? null,
                techStack: $validated['tech_stack'] ?? null,
                demoUrl: $validated['demo_url'] ?? null,
                archivePath: $archivePath,
                archiveOriginalName: $archiveOriginalName,
                archiveSize: $archiveSize,
            );
        } catch (ChallengeException $exception) {
            if ($archivePath !== null) {
                Storage::delete($archivePath);
            }

            throw ValidationException::withMessages(['submission' => $exception->getMessage()]);
        }

        return to_route('challenges.show', $challenge);
    }

    public function show(Request $request, Submission $submission): Response
    {
        Gate::authorize('view', $submission);

        $submission->load([
            'challenge:id,title,slug,status,blind_review,submission_format',
            'candidate:id,name,email',
            'homologationEvents.actor:id,name',
        ]);

        $user = $request->user();
        $isBlind = $submission->challenge->isBlindFor($user);
        $canViewAppealDetails = ! $isBlind && ($user->isAdmin() || $submission->candidate_id === $user->id);
        $returnAssignmentId = null;
        $requestedAssignmentId = $request->integer('assignment');

        if ($requestedAssignmentId > 0) {
            $assignment = EvaluationAssignment::query()
                ->whereKey($requestedAssignmentId)
                ->where('submission_id', $submission->id)
                ->first();

            if ($assignment !== null && ($user->isAdmin() || $assignment->evaluator_id === $user->id)) {
                $returnAssignmentId = $assignment->id;
            }
        } elseif ($user->isEvaluator()) {
            $foundAssignmentId = EvaluationAssignment::query()
                ->where('submission_id', $submission->id)
                ->where('evaluator_id', $user->id)
                ->value('id');

            $returnAssignmentId = $foundAssignmentId !== null ? (int) $foundAssignmentId : null;
        }

        return Inertia::render('submissions/show', [
            'submission' => [
                'id' => $submission->id,
                'title' => $submission->title,
                'repository_url' => $isBlind ? null : $submission->repository_url,
                'tech_stack' => $submission->tech_stack,
                'demo_url' => $isBlind ? null : $submission->demo_url,
                'archive' => $submission->hasArchive() ? [
                    'name' => $isBlind
                        ? sprintf('submissao-%d.zip', $submission->id)
                        : ($submission->archive_original_name ?? basename((string) $submission->archive_path)),
                    'size' => $submission->archive_size,
                    'download_url' => route('submissions.archive', $submission),
                ] : null,
                'notes' => $submission->notes,
                'submitted_at' => $submission->submitted_at->toIso8601String(),
                'homologation_status' => $submission->homologation_status->value,
                'homologation_status_label' => $submission->homologation_status->label(),
                'homologation_notes' => $canViewAppealDetails ? $submission->homologation_notes : null,
                'homologated_at' => $submission->homologated_at?->toIso8601String(),
                'appeal_status' => $canViewAppealDetails ? $submission->appealStatus()->value : 'none',
                'appeal_status_label' => $canViewAppealDetails ? $submission->appealStatus()->label() : null,
                'appeal_allowed' => $canViewAppealDetails && $submission->homologation_appeal_allowed,
                'allow_resubmission' => $canViewAppealDetails && $submission->homologation_allow_resubmission,
                'appeal_deadline' => $canViewAppealDetails ? $submission->homologation_appeal_deadline?->toIso8601String() : null,
                'appeal_window_expired' => $canViewAppealDetails && $submission->isAppealWindowExpired(),
                'can_submit_appeal' => $user->can('appeal', $submission) && $submission->canSubmitAppeal(),
                'is_definitively_rejected' => $canViewAppealDetails && $submission->isDefinitivelyRejected(),
                'appeal_reason' => $canViewAppealDetails ? $submission->homologation_appeal_reason : null,
                'appealed_at' => $canViewAppealDetails ? $submission->homologation_appealed_at?->toIso8601String() : null,
                'appeal_decision_notes' => $canViewAppealDetails ? $submission->homologation_appeal_decision_notes : null,
                'appeal_resolved_at' => $canViewAppealDetails ? $submission->homologation_appeal_resolved_at?->toIso8601String() : null,
                'homologation_events' => $canViewAppealDetails
                    ? $submission->homologationEvents
                        ->map(static fn (SubmissionHomologationEvent $event): array => [
                            'id' => $event->id,
                            'action' => $event->action->value,
                            'action_label' => $event->action->label(),
                            'actor_name' => $event->actor?->name,
                            'notes' => $event->notes,
                            'metadata' => $event->metadata,
                            'created_at' => $event->created_at?->toIso8601String(),
                        ])
                        ->values()
                        ->all()
                    : [],
                'is_blind' => $isBlind,
                'candidate' => [
                    'id' => $isBlind ? null : $submission->candidate->id,
                    'name' => $isBlind ? $submission->maskedCandidateLabel() : $submission->candidate->name,
                    'email' => $isBlind ? null : $submission->candidate->email,
                ],
                'challenge' => [
                    'id' => $submission->challenge->id,
                    'title' => $submission->challenge->title,
                    'slug' => $submission->challenge->slug,
                    'status' => $submission->challenge->status->value,
                    'status_label' => $submission->challenge->status->label(),
                    'submission_format' => ($submission->challenge->submission_format ?? SubmissionFormat::BOTH)->value,
                    'blind_review' => $submission->challenge->blind_review,
                ],
            ],
            'returnAssignmentId' => $returnAssignmentId,
        ]);
    }

    public function downloadArchive(Request $request, Submission $submission): StreamedResponse
    {
        $submission->loadMissing('challenge');

        Gate::authorize('view', $submission);

        $path = (string) $submission->archive_path;

        if (! $submission->hasArchive() || ! Storage::exists($path)) {
            abort(404, 'Arquivo da submissão não encontrado');
        }

        if ($submission->challenge->isBlindFor($request->user())) {
            $safeName = sprintf('submissao-%d.zip', $submission->id);
        } else {
            $safeName = preg_replace(
                '/[^\w.\- ]+/u',
                '_',
                $submission->archive_original_name ?? basename($path),
            ) ?: 'submission.zip';
        }

        return Storage::download($path, $safeName, [
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }
}
