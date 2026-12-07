<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Actions\Challenges\SubmitChallengeEntryAction;
use App\Domain\Evaluation\Exceptions\ChallengeException;
use App\Http\Requests\Submissions\StoreSubmissionRequest;
use App\Models\Challenge;
use App\Models\Submission;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class SubmissionController extends Controller
{
    public function store(
        StoreSubmissionRequest $request,
        Challenge $challenge,
        SubmitChallengeEntryAction $submitEntry,
    ): RedirectResponse {
        $validated = $request->validated();

        try {
            $submitEntry->execute(
                challenge: $challenge,
                candidate: $request->user(),
                title: (string) $validated['title'],
                repositoryUrl: $validated['repository_url'] ?? null,
                notes: $validated['notes'] ?? null,
            );
        } catch (ChallengeException $exception) {
            throw ValidationException::withMessages(['submission' => $exception->getMessage()]);
        }

        return to_route('challenges.show', $challenge);
    }

    public function show(Submission $submission): Response
    {
        Gate::authorize('view', $submission);

        $submission->load(['challenge:id,title,slug,status', 'candidate:id,name,email']);

        return Inertia::render('submissions/show', [
            'submission' => [
                'id' => $submission->id,
                'title' => $submission->title,
                'repository_url' => $submission->repository_url,
                'notes' => $submission->notes,
                'submitted_at' => $submission->submitted_at->toIso8601String(),
                'candidate' => [
                    'id' => $submission->candidate->id,
                    'name' => $submission->candidate->name,
                    'email' => $submission->candidate->email,
                ],
                'challenge' => [
                    'id' => $submission->challenge->id,
                    'title' => $submission->challenge->title,
                    'slug' => $submission->challenge->slug,
                    'status' => $submission->challenge->status->value,
                    'status_label' => $submission->challenge->status->label(),
                ],
            ],
        ]);
    }
}
