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

    public function show(Submission $submission): Response
    {
        Gate::authorize('view', $submission);

        $submission->load(['challenge:id,title,slug,status', 'candidate:id,name,email']);

        return Inertia::render('submissions/show', [
            'submission' => [
                'id' => $submission->id,
                'title' => $submission->title,
                'repository_url' => $submission->repository_url,
                'tech_stack' => $submission->tech_stack,
                'demo_url' => $submission->demo_url,
                'archive' => $submission->hasArchive() ? [
                    'name' => $submission->archive_original_name ?? basename((string) $submission->archive_path),
                    'size' => $submission->archive_size,
                    'download_url' => route('submissions.archive', $submission),
                ] : null,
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

    public function downloadArchive(Submission $submission): StreamedResponse
    {
        Gate::authorize('view', $submission);

        $path = (string) $submission->archive_path;

        if (! $submission->hasArchive() || ! Storage::exists($path)) {
            abort(404, 'Arquivo da submissão não encontrado');
        }

        $safeName = preg_replace(
            '/[^\w.\- ]+/u',
            '_',
            $submission->archive_original_name ?? basename($path),
        ) ?: 'submission.zip';

        return Storage::download($path, $safeName, [
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }
}
