<?php

declare(strict_types=1);

namespace App\Actions\Challenges;

use App\Domain\Evaluation\Exceptions\ChallengeException;
use App\Enums\ChallengeAuditEvent;
use App\Enums\ChallengeStatus;
use App\Models\Challenge;
use App\Models\User;
use App\Notifications\ChallengeClosed;
use App\Support\ChallengeAuditLogger;
use Illuminate\Support\Facades\Notification;

final readonly class TransitionChallengeStatusAction
{
    public function __construct(
        private ChallengeAuditLogger $auditLogger = new ChallengeAuditLogger,
    ) {}

    public function execute(
        Challenge $challenge,
        ChallengeStatus $targetStatus,
        ?string $closureReason = null,
        ?string $closureDocumentPath = null,
        ?string $closureDocumentOriginalName = null,
        ?int $closureDocumentSize = null,
        ?User $actor = null,
    ): Challenge {
        $previousStatus = $challenge->status;

        $allowedTransitions = match ($previousStatus) {
            ChallengeStatus::DRAFT => [ChallengeStatus::OPEN],
            ChallengeStatus::OPEN => [ChallengeStatus::EVALUATING, ChallengeStatus::CLOSED],
            ChallengeStatus::EVALUATING => [ChallengeStatus::CLOSED],
            ChallengeStatus::CLOSED => [],
        };

        if (! in_array($targetStatus, $allowedTransitions, true)) {
            throw ChallengeException::invalidStatusTransition($previousStatus, $targetStatus);
        }

        if ($previousStatus === ChallengeStatus::DRAFT && $targetStatus === ChallengeStatus::OPEN) {
            $pendingInvitations = $challenge->activePendingInvitationsCount();

            if ($pendingInvitations > 0) {
                throw ChallengeException::pendingInvitationsBlockOpening($pendingInvitations);
            }

            $confirmedEvaluators = $challenge->evaluators()->count();

            if ($confirmedEvaluators < $challenge->evaluators_per_submission) {
                throw ChallengeException::insufficientConfirmedEvaluatorsToOpen(
                    $confirmedEvaluators,
                    $challenge->evaluators_per_submission,
                );
            }
        }

        $attributes = ['status' => $targetStatus];

        if ($targetStatus === ChallengeStatus::CLOSED) {
            if ($challenge->closed_at === null) {
                $attributes['closed_at'] = now();
            }

            $trimmedReason = $closureReason !== null ? trim($closureReason) : '';
            if ($trimmedReason !== '') {
                $attributes['closure_reason'] = $trimmedReason;
            }

            if ($closureDocumentPath !== null) {
                $attributes['closure_document_path'] = $closureDocumentPath;
                $attributes['closure_document_original_name'] = $closureDocumentOriginalName;
                $attributes['closure_document_size'] = $closureDocumentSize;
            }
        }

        $challenge->update($attributes);

        $updated = $challenge->refresh();

        if ($targetStatus === ChallengeStatus::CLOSED) {
            $this->auditLogger->log(
                challenge: $updated,
                event: ChallengeAuditEvent::CHALLENGE_CLOSED,
                summary: "Desafio encerrado (de {$previousStatus->label()} para {$targetStatus->label()})",
                actor: $actor,
                metadata: [
                    'from_status' => $previousStatus->label(),
                    'to_status' => $targetStatus->label(),
                    'closure_reason' => $updated->closure_reason,
                    'has_closure_document' => $updated->hasClosureDocument() ? 'Sim' : null,
                ],
            );

            $recipientIds = $updated->evaluators()->pluck('users.id')
                ->merge($updated->enrolledCandidates()->pluck('users.id'))
                ->merge($updated->submissions()->pluck('candidate_id'))
                ->unique()
                ->values()
                ->all();

            if ($recipientIds !== []) {
                $recipients = User::query()
                    ->whereIn('id', $recipientIds)
                    ->get();

                if ($recipients->isNotEmpty()) {
                    Notification::send($recipients, new ChallengeClosed($updated));
                }
            }
        } else {
            $this->auditLogger->log(
                challenge: $updated,
                event: ChallengeAuditEvent::STATUS_CHANGED,
                summary: "Status alterado de {$previousStatus->label()} para {$targetStatus->label()}",
                actor: $actor,
                metadata: [
                    'from_status' => $previousStatus->label(),
                    'to_status' => $targetStatus->label(),
                ],
            );
        }

        return $updated;
    }
}
