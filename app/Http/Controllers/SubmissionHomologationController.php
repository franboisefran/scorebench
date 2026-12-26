<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Actions\Evaluation\HomologateSubmissionAction;
use App\Actions\Evaluation\ResolveHomologationAppealAction;
use App\Domain\Evaluation\Exceptions\EvaluationWorkflowException;
use App\Enums\HomologationAppealStatus;
use App\Enums\HomologationRejectionMode;
use App\Enums\HomologationStatus;
use App\Models\Challenge;
use App\Models\Submission;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class SubmissionHomologationController extends Controller
{
    public function update(
        Request $request,
        Challenge $challenge,
        Submission $submission,
        HomologateSubmissionAction $homologate,
    ): RedirectResponse {
        Gate::authorize('update', $challenge);

        abort_unless($submission->challenge_id === $challenge->id, 404);

        $validated = $request->validate([
            'status' => ['required', Rule::enum(HomologationStatus::class)],
            'notes' => ['nullable', 'string', 'max:1000'],
            'rejection_mode' => ['nullable', Rule::enum(HomologationRejectionMode::class)],
            'is_reversion' => ['nullable', 'boolean'],
        ]);

        $rejectionMode = isset($validated['rejection_mode'])
            ? HomologationRejectionMode::from((string) $validated['rejection_mode'])
            : HomologationRejectionMode::WITH_APPEAL;

        try {
            $homologate->execute(
                admin: $request->user(),
                submission: $submission,
                status: HomologationStatus::from((string) $validated['status']),
                notes: $validated['notes'] ?? null,
                rejectionMode: $rejectionMode,
                isReversion: $request->boolean('is_reversion'),
            );
        } catch (EvaluationWorkflowException $exception) {
            throw ValidationException::withMessages(['homologation' => $exception->getMessage()]);
        }

        return to_route('challenges.show', $challenge);
    }

    public function resolveAppeal(
        Request $request,
        Challenge $challenge,
        Submission $submission,
        ResolveHomologationAppealAction $resolveAppeal,
    ): RedirectResponse {
        Gate::authorize('update', $challenge);

        abort_unless($submission->challenge_id === $challenge->id, 404);

        $validated = $request->validate([
            'decision' => ['required', Rule::in(['grant', 'deny'])],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        try {
            $resolveAppeal->execute(
                admin: $request->user(),
                submission: $submission,
                grant: $validated['decision'] === 'grant',
                notes: $validated['notes'] ?? null,
            );
        } catch (EvaluationWorkflowException $exception) {
            throw ValidationException::withMessages(['homologation' => $exception->getMessage()]);
        }

        return to_route('challenges.show', $challenge);
    }

    public function approveAll(
        Request $request,
        Challenge $challenge,
        HomologateSubmissionAction $homologate,
    ): RedirectResponse {
        Gate::authorize('update', $challenge);

        try {
            $homologate->approveAllPending($request->user(), $challenge);
        } catch (EvaluationWorkflowException $exception) {
            throw ValidationException::withMessages(['homologation' => $exception->getMessage()]);
        }

        return to_route('challenges.show', $challenge);
    }

    public function pdf(Challenge $challenge): Response
    {
        Gate::authorize('update', $challenge);

        $submissions = $challenge->submissions()
            ->with(['candidate:id,name,email', 'homologator:id,name', 'appealResolver:id,name', 'homologationEvents.actor:id,name'])
            ->oldest('submitted_at')
            ->get();

        $counts = [
            'total' => $submissions->count(),
            'approved' => $submissions->where('homologation_status', HomologationStatus::APPROVED)->count(),
            'rejected' => $submissions->where('homologation_status', HomologationStatus::REJECTED)->count(),
            'pending' => $submissions->where('homologation_status', HomologationStatus::PENDING)->count(),
            'pending_appeals' => $submissions->filter(static fn (Submission $s): bool => $s->hasPendingAppeal())->count(),
            'resolved_appeals' => $submissions->filter(
                static fn (Submission $s): bool => in_array(
                    $s->appealStatus(),
                    [HomologationAppealStatus::GRANTED, HomologationAppealStatus::DENIED],
                    true,
                )
            )->count(),
        ];

        $pdf = Pdf::setOptions([
            'isRemoteEnabled' => false,
            'isPhpEnabled' => false,
        ])->loadView('reports.homologation', [
            'challenge' => $challenge,
            'submissions' => $submissions,
            'counts' => $counts,
            'issuedAt' => now()->timezone('America/Sao_Paulo')->format('d/m/Y H:i'),
        ])->setPaper('a4', 'portrait');

        return $pdf->download("homologacao-{$challenge->slug}.pdf")
            ->header('X-Content-Type-Options', 'nosniff');
    }
}
