<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Actions\Evaluation\AllocateChallengeEvaluatorsAction;
use App\Domain\Evaluation\Exceptions\EvaluationWorkflowException;
use App\Domain\Evaluation\Exceptions\InvalidAllocationException;
use App\Models\Challenge;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

class ChallengeAllocationController extends Controller
{
    public function __invoke(
        Request $request,
        Challenge $challenge,
        AllocateChallengeEvaluatorsAction $allocateEvaluators,
    ): RedirectResponse {
        Gate::authorize('allocate', $challenge);

        try {
            $created = $allocateEvaluators->execute($challenge, $request->user());
        } catch (EvaluationWorkflowException|InvalidAllocationException $exception) {
            throw ValidationException::withMessages(['allocation' => $exception->getMessage()]);
        }

        if ($created->isEmpty()) {
            throw ValidationException::withMessages([
                'allocation' => 'Todas as submissões homologadas já possuem a quantidade mínima de avaliadores alocados',
            ]);
        }

        return to_route('challenges.show', $challenge);
    }
}
