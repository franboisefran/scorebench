<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Actions\Challenges\ManageChallengeEnrollmentAction;
use App\Domain\Evaluation\Exceptions\ChallengeException;
use App\Models\Challenge;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

class ChallengeEnrollmentController extends Controller
{
    public function store(
        Request $request,
        Challenge $challenge,
        ManageChallengeEnrollmentAction $manageEnrollment,
    ): RedirectResponse {
        Gate::authorize('view', $challenge);
        abort_unless($request->user()?->isCandidate(), 403);

        try {
            $manageEnrollment->enroll($challenge, $request->user());
        } catch (ChallengeException $exception) {
            throw ValidationException::withMessages(['enrollment' => $exception->getMessage()]);
        }

        return to_route('challenges.show', $challenge);
    }

    public function destroy(
        Request $request,
        Challenge $challenge,
        ManageChallengeEnrollmentAction $manageEnrollment,
    ): RedirectResponse {
        Gate::authorize('view', $challenge);
        abort_unless($request->user()?->isCandidate(), 403);

        try {
            $manageEnrollment->cancel($challenge, $request->user());
        } catch (ChallengeException $exception) {
            throw ValidationException::withMessages(['enrollment' => $exception->getMessage()]);
        }

        return to_route('challenges.show', $challenge);
    }
}
