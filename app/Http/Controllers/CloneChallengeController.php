<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Actions\Challenges\CloneChallengeAction;
use App\Models\Challenge;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class CloneChallengeController extends Controller
{
    public function __invoke(
        Request $request,
        Challenge $challenge,
        CloneChallengeAction $cloneChallenge,
    ): RedirectResponse {
        Gate::authorize('create', Challenge::class);

        $clone = $cloneChallenge->execute($request->user(), $challenge);

        return to_route('challenges.edit', $clone);
    }
}
