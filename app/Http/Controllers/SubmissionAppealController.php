<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Actions\Evaluation\SubmitHomologationAppealAction;
use App\Domain\Evaluation\Exceptions\EvaluationWorkflowException;
use App\Http\Requests\Submissions\StoreSubmissionAppealRequest;
use App\Models\Submission;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

class SubmissionAppealController extends Controller
{
    public function store(
        StoreSubmissionAppealRequest $request,
        Submission $submission,
        SubmitHomologationAppealAction $submitAppeal,
    ): RedirectResponse {
        $validated = $request->validated();
        $previousArchivePath = $submission->archive_path;

        $resubmissionData = [];
        $newArchivePath = null;

        if ($submission->homologation_allow_resubmission) {
            foreach (['repository_url', 'demo_url', 'tech_stack', 'notes'] as $field) {
                if ($request->exists($field)) {
                    $resubmissionData[$field] = $validated[$field] ?? null;
                }
            }

            if ($request->hasFile('archive')) {
                $file = $request->file('archive');
                $newArchivePath = $file->store('submissions/archives');
                $resubmissionData['archive_path'] = $newArchivePath;
                $resubmissionData['archive_original_name'] = $file->getClientOriginalName();
                $resubmissionData['archive_size'] = $file->getSize() ?: null;
            }
        }

        try {
            $submitAppeal->execute(
                candidate: $request->user(),
                submission: $submission,
                reason: (string) $validated['reason'],
                resubmissionData: $resubmissionData,
            );
        } catch (EvaluationWorkflowException $exception) {
            if ($newArchivePath !== null) {
                Storage::delete($newArchivePath);
            }

            throw ValidationException::withMessages(['appeal' => $exception->getMessage()]);
        }

        if ($newArchivePath !== null && $previousArchivePath !== null && $previousArchivePath !== $newArchivePath) {
            Storage::delete($previousArchivePath);
        }

        return back();
    }
}
