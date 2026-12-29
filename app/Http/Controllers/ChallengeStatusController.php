<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Actions\Challenges\TransitionChallengeStatusAction;
use App\Domain\Evaluation\Exceptions\ChallengeException;
use App\Enums\ChallengeStatus;
use App\Http\Requests\Challenges\TransitionChallengeStatusRequest;
use App\Models\Challenge;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

class ChallengeStatusController extends Controller
{
    public function __invoke(
        TransitionChallengeStatusRequest $request,
        Challenge $challenge,
        TransitionChallengeStatusAction $transitionStatus,
    ): RedirectResponse {
        $validated = $request->validated();
        $targetStatus = $request->enum('status', ChallengeStatus::class);

        $closureDocumentPath = null;
        $closureDocumentOriginalName = null;
        $closureDocumentSize = null;

        if ($targetStatus === ChallengeStatus::CLOSED && $request->hasFile('closure_document')) {
            $file = $request->file('closure_document');
            $closureDocumentPath = $file->store('challenges/closures');
            $closureDocumentOriginalName = $file->getClientOriginalName();
            $closureDocumentSize = $file->getSize() ?: null;
        }

        try {
            $transitionStatus->execute(
                challenge: $challenge,
                targetStatus: $targetStatus,
                closureReason: isset($validated['closure_reason']) ? (string) $validated['closure_reason'] : null,
                closureDocumentPath: $closureDocumentPath,
                closureDocumentOriginalName: $closureDocumentOriginalName,
                closureDocumentSize: $closureDocumentSize,
                actor: $request->user(),
            );
        } catch (ChallengeException $exception) {
            if ($closureDocumentPath !== null) {
                Storage::delete($closureDocumentPath);
            }

            throw ValidationException::withMessages(['status' => $exception->getMessage()]);
        }

        return to_route('challenges.show', $challenge);
    }
}
