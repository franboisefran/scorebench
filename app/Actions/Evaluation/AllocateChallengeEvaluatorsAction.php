<?php

declare(strict_types=1);

namespace App\Actions\Evaluation;

use App\Domain\Evaluation\Data\AllocationSubmission;
use App\Domain\Evaluation\Exceptions\EvaluationWorkflowException;
use App\Domain\Evaluation\Services\EvaluatorAllocator;
use App\Enums\AssignmentStatus;
use App\Enums\ChallengeAuditEvent;
use App\Enums\ChallengeStatus;
use App\Enums\HomologationAppealStatus;
use App\Enums\HomologationStatus;
use App\Enums\UserRole;
use App\Models\Challenge;
use App\Models\EvaluationAssignment;
use App\Models\User;
use App\Notifications\EvaluationsAllocated;
use App\Support\ChallengeAuditLogger;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;

final readonly class AllocateChallengeEvaluatorsAction
{
    public function __construct(
        private EvaluatorAllocator $allocator,
        private ChallengeAuditLogger $auditLogger = new ChallengeAuditLogger,
    ) {}

    /**
     * @return Collection<int, EvaluationAssignment>
     */
    public function execute(Challenge $challenge, ?User $actor = null): Collection
    {
        if (! in_array($challenge->status, [ChallengeStatus::OPEN, ChallengeStatus::EVALUATING], true)) {
            throw EvaluationWorkflowException::challengeNotReadyForAllocation($challenge->status);
        }

        $pendingHomologationCount = $challenge->submissions()
            ->where('homologation_status', HomologationStatus::PENDING->value)
            ->count();

        if ($pendingHomologationCount > 0) {
            throw EvaluationWorkflowException::pendingHomologationExists($pendingHomologationCount);
        }

        $pendingAppealsCount = $challenge->submissions()
            ->where('homologation_appeal_status', HomologationAppealStatus::PENDING->value)
            ->count();

        if ($pendingAppealsCount > 0) {
            throw EvaluationWorkflowException::pendingAppealsExist($pendingAppealsCount);
        }

        $evaluatorIds = $challenge->evaluators()
            ->where('users.role', UserRole::EVALUATOR->value)
            ->pluck('users.id')
            ->map(static fn (mixed $id): int => (int) $id)
            ->values()
            ->all();

        $submissions = $challenge->submissions()
            ->where('homologation_status', HomologationStatus::APPROVED->value)
            ->with('assignments:id,submission_id,evaluator_id')
            ->orderBy('id')
            ->get();

        if ($submissions->isEmpty()) {
            if ($challenge->submissions()->exists()) {
                throw EvaluationWorkflowException::noApprovedSubmissionsToAllocate();
            }

            throw EvaluationWorkflowException::noSubmissionsToAllocate();
        }

        $allocationSubmissions = $submissions
            ->map(static fn ($submission): AllocationSubmission => new AllocationSubmission(
                submissionId: $submission->id,
                existingEvaluatorIds: $submission->assignments
                    ->pluck('evaluator_id')
                    ->map(static fn (mixed $id): int => (int) $id)
                    ->values()
                    ->all(),
            ))
            ->values()
            ->all();

        $planned = $this->allocator->allocate(
            submissions: $allocationSubmissions,
            evaluatorIds: $evaluatorIds,
            evaluatorsPerSubmission: $challenge->evaluators_per_submission,
        );

        return DB::transaction(function () use ($challenge, $planned, $actor): Collection {
            $created = new Collection;

            foreach ($planned as $item) {
                $created->push(EvaluationAssignment::create([
                    'challenge_id' => $challenge->id,
                    'submission_id' => $item->submissionId,
                    'evaluator_id' => $item->evaluatorId,
                    'status' => AssignmentStatus::PENDING,
                ]));
            }

            $transitionedToEvaluating = false;

            if ($challenge->status === ChallengeStatus::OPEN && $created->isNotEmpty()) {
                $challenge->update(['status' => ChallengeStatus::EVALUATING]);
                $transitionedToEvaluating = true;
            }

            if ($created->isNotEmpty()) {
                $countsByEvaluator = $created->countBy('evaluator_id');
                $evaluators = User::query()
                    ->whereIn('id', $countsByEvaluator->keys()->all())
                    ->get()
                    ->keyBy('id');

                foreach ($countsByEvaluator as $evaluatorId => $count) {
                    $evaluators->get($evaluatorId)?->notify(new EvaluationsAllocated($challenge, (int) $count));
                }

                $this->auditLogger->log(
                    challenge: $challenge,
                    event: ChallengeAuditEvent::ALLOCATION_AUTO_RUN,
                    summary: "Alocação automática executada: {$created->count()} avaliação(ões) distribuída(s) entre {$countsByEvaluator->count()} avaliador(es)",
                    actor: $actor,
                    metadata: [
                        'assignments_created' => $created->count(),
                        'evaluators_count' => $countsByEvaluator->count(),
                    ],
                );

                if ($transitionedToEvaluating) {
                    $this->auditLogger->log(
                        challenge: $challenge,
                        event: ChallengeAuditEvent::STATUS_CHANGED,
                        summary: 'Status alterado automaticamente de Aberto para Em avaliação ao iniciar a alocação da banca',
                        actor: $actor,
                        metadata: [
                            'from_status' => ChallengeStatus::OPEN->label(),
                            'to_status' => ChallengeStatus::EVALUATING->label(),
                        ],
                    );
                }
            }

            return $created;
        });
    }
}
