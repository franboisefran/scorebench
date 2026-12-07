<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Actions\Challenges\TransitionChallengeStatusAction;
use App\Domain\Evaluation\Exceptions\ChallengeException;
use App\Enums\ChallengeStatus;
use App\Http\Requests\Challenges\TransitionChallengeStatusRequest;
use App\Models\Challenge;
use Illuminate\Http\RedirectResponse;
use Illuminate\Validation\ValidationException;

class ChallengeStatusController extends Controller
{
    public function __invoke(
        TransitionChallengeStatusRequest $request,
        Challenge $challenge,
        TransitionChallengeStatusAction $transitionStatus,
    ): RedirectResponse {
        $targetStatus = $request->enum('status', ChallengeStatus::class);

        try {
            $transitionStatus->execute($challenge, $targetStatus);
        } catch (ChallengeException $exception) {
            throw ValidationException::withMessages(['status' => $exception->getMessage()]);
        }

        return to_route('challenges.show', $challenge);
    }
}
