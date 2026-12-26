<?php

declare(strict_types=1);

namespace App\Actions\Evaluation;

use App\Domain\Evaluation\Exceptions\EvaluationWorkflowException;
use App\Enums\ChallengeStatus;
use App\Enums\HomologationAppealStatus;
use App\Enums\HomologationEventAction;
use App\Enums\HomologationStatus;
use App\Enums\SubmissionFormat;
use App\Models\Submission;
use App\Models\SubmissionHomologationEvent;
use App\Models\User;
use Illuminate\Support\Facades\DB;

final readonly class SubmitHomologationAppealAction
{
    /**
     * @param array{
     *     repository_url?: ?string,
     *     demo_url?: ?string,
     *     tech_stack?: ?string,
     *     notes?: ?string,
     *     archive_path?: ?string,
     *     archive_original_name?: ?string,
     *     archive_size?: ?int,
     * } $resubmissionData
     */
    public function execute(
        User $candidate,
        Submission $submission,
        string $reason,
        array $resubmissionData = [],
    ): Submission {
        $submission->loadMissing('challenge');
        $challenge = $submission->challenge;

        if ($challenge->status !== ChallengeStatus::OPEN) {
            throw EvaluationWorkflowException::appealChallengeNotOpen();
        }

        if ($submission->homologation_status !== HomologationStatus::REJECTED || ! $submission->homologation_appeal_allowed) {
            throw EvaluationWorkflowException::appealNotAllowed();
        }

        if ($submission->appealStatus() !== HomologationAppealStatus::NONE) {
            throw EvaluationWorkflowException::appealAlreadySubmitted();
        }

        if ($submission->isAppealWindowExpired()) {
            throw EvaluationWorkflowException::appealDeadlinePassed();
        }

        $cleanReason = trim($reason);

        if ($cleanReason === '') {
            throw EvaluationWorkflowException::appealReasonRequired();
        }

        return DB::transaction(function () use ($candidate, $submission, $challenge, $cleanReason, $resubmissionData): Submission {
            $updates = [
                'homologation_appeal_status' => HomologationAppealStatus::PENDING,
                'homologation_appeal_reason' => $cleanReason,
                'homologation_appealed_at' => now(),
            ];

            $changes = [];

            if ($submission->homologation_allow_resubmission) {
                $format = $challenge->submission_format ?? SubmissionFormat::BOTH;

                if (array_key_exists('repository_url', $resubmissionData) && $format !== SubmissionFormat::ARCHIVE) {
                    $newRepo = $this->cleanNullable($resubmissionData['repository_url']);
                    if ($newRepo !== $submission->repository_url) {
                        $changes['repository_url'] = ['from' => $submission->repository_url, 'to' => $newRepo];
                        $updates['repository_url'] = $newRepo;
                    }
                }

                if (array_key_exists('demo_url', $resubmissionData)) {
                    $newDemo = $this->cleanNullable($resubmissionData['demo_url']);
                    if ($newDemo !== $submission->demo_url) {
                        $changes['demo_url'] = ['from' => $submission->demo_url, 'to' => $newDemo];
                        $updates['demo_url'] = $newDemo;
                    }
                }

                if (array_key_exists('tech_stack', $resubmissionData)) {
                    $newStack = $this->cleanNullable($resubmissionData['tech_stack']);
                    if ($newStack !== $submission->tech_stack) {
                        $changes['tech_stack'] = ['from' => $submission->tech_stack, 'to' => $newStack];
                        $updates['tech_stack'] = $newStack;
                    }
                }

                if (array_key_exists('notes', $resubmissionData)) {
                    $newNotes = $this->cleanNullable($resubmissionData['notes']);
                    if ($newNotes !== $submission->notes) {
                        $changes['notes'] = ['updated' => true];
                        $updates['notes'] = $newNotes;
                    }
                }

                if (! empty($resubmissionData['archive_path']) && $format !== SubmissionFormat::REPOSITORY) {
                    $changes['archive'] = [
                        'from' => $submission->archive_original_name,
                        'to' => $resubmissionData['archive_original_name'] ?? null,
                    ];
                    $updates['archive_path'] = $resubmissionData['archive_path'];
                    $updates['archive_original_name'] = $resubmissionData['archive_original_name'] ?? null;
                    $updates['archive_size'] = $resubmissionData['archive_size'] ?? null;
                }

                $resultingRepo = array_key_exists('repository_url', $updates)
                    ? $updates['repository_url']
                    : $submission->repository_url;
                $resultingArchive = array_key_exists('archive_path', $updates)
                    ? $updates['archive_path']
                    : $submission->archive_path;

                if (($resultingRepo === null || $resultingRepo === '') && ($resultingArchive === null || $resultingArchive === '')) {
                    throw EvaluationWorkflowException::resubmissionRequiresDeliveryArtifact();
                }
            }

            $submission->update($updates);

            SubmissionHomologationEvent::create([
                'submission_id' => $submission->id,
                'actor_id' => $candidate->id,
                'action' => HomologationEventAction::APPEAL_SUBMITTED,
                'notes' => $cleanReason,
                'metadata' => $changes !== [] ? ['resubmission_changes' => $changes] : null,
            ]);

            return $submission->fresh(['homologationEvents.actor']);
        });
    }

    private function cleanNullable(?string $value): ?string
    {
        if ($value === null) {
            return null;
        }

        $trimmed = trim($value);

        return $trimmed === '' ? null : $trimmed;
    }
}
