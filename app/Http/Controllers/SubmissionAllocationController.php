<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Actions\Evaluation\ManageSubmissionAllocationAction;
use App\Domain\Evaluation\Exceptions\SubmissionAllocationException;
use App\Models\Challenge;
use App\Models\EvaluationAssignment;
use App\Models\Submission;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

class SubmissionAllocationController extends Controller
{
    public function store(
        Request $request,
        Challenge $challenge,
        Submission $submission,
        ManageSubmissionAllocationAction $allocationAction,
    ): RedirectResponse {
        Gate::authorize('allocate', $challenge);
        abort_if($submission->challenge_id !== $challenge->id, 404);

        $validated = $request->validate([
            'evaluator_id' => ['required', 'integer', 'exists:users,id'],
        ]);

        $evaluator = User::query()->findOrFail((int) $validated['evaluator_id']);

        try {
            $allocationAction->assign($challenge, $submission, $evaluator, $request->user());
        } catch (SubmissionAllocationException $exception) {
            throw ValidationException::withMessages(['manual_allocation' => $exception->getMessage()]);
        }

        return to_route('challenges.show', $challenge);
    }

    public function update(
        Request $request,
        Challenge $challenge,
        Submission $submission,
        EvaluationAssignment $assignment,
        ManageSubmissionAllocationAction $allocationAction,
    ): RedirectResponse {
        Gate::authorize('allocate', $challenge);
        abort_if($submission->challenge_id !== $challenge->id, 404);
        abort_if($assignment->challenge_id !== $challenge->id || $assignment->submission_id !== $submission->id, 404);

        $validated = $request->validate([
            'evaluator_id' => ['required', 'integer', 'exists:users,id'],
        ]);

        $newEvaluator = User::query()->findOrFail((int) $validated['evaluator_id']);

        try {
            $allocationAction->reassign($challenge, $submission, $assignment, $newEvaluator, $request->user());
        } catch (SubmissionAllocationException $exception) {
            throw ValidationException::withMessages(['manual_allocation' => $exception->getMessage()]);
        }

        return to_route('challenges.show', $challenge);
    }

    public function destroy(
        Request $request,
        Challenge $challenge,
        Submission $submission,
        EvaluationAssignment $assignment,
        ManageSubmissionAllocationAction $allocationAction,
    ): RedirectResponse {
        Gate::authorize('allocate', $challenge);
        abort_if($submission->challenge_id !== $challenge->id, 404);
        abort_if($assignment->challenge_id !== $challenge->id || $assignment->submission_id !== $submission->id, 404);

        try {
            $allocationAction->remove($challenge, $submission, $assignment, $request->user());
        } catch (SubmissionAllocationException $exception) {
            throw ValidationException::withMessages(['manual_allocation' => $exception->getMessage()]);
        }

        return to_route('challenges.show', $challenge);
    }
}
