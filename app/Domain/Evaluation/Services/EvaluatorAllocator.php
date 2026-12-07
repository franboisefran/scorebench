<?php

declare(strict_types=1);

namespace App\Domain\Evaluation\Services;

use App\Domain\Evaluation\Data\AllocationSubmission;
use App\Domain\Evaluation\Data\PlannedAssignment;
use App\Domain\Evaluation\Exceptions\InvalidAllocationException;

final class EvaluatorAllocator
{
    /**
     * @param  list<AllocationSubmission>  $submissions
     * @param  list<int>  $evaluatorIds
     * @return list<PlannedAssignment>
     */
    public function allocate(
        array $submissions,
        array $evaluatorIds,
        int $evaluatorsPerSubmission,
    ): array {
        if ($evaluatorsPerSubmission < 1) {
            throw InvalidAllocationException::invalidEvaluatorsPerSubmission();
        }

        if ($submissions === []) {
            return [];
        }

        $pool = array_values(array_unique($evaluatorIds));
        sort($pool);

        /** @var array<int, int> $load */
        $load = array_fill_keys($pool, 0);

        foreach ($submissions as $submission) {
            foreach (array_unique($submission->existingEvaluatorIds) as $evaluatorId) {
                if (array_key_exists($evaluatorId, $load)) {
                    $load[$evaluatorId]++;
                }
            }
        }

        /** @var list<array{submission: AllocationSubmission, needed: int, available: list<int>}> $pending */
        $pending = [];

        foreach ($submissions as $submission) {
            $existing = array_values(array_unique($submission->existingEvaluatorIds));
            $needed = $evaluatorsPerSubmission - count($existing);

            if ($needed <= 0) {
                continue;
            }

            if ($pool === []) {
                throw InvalidAllocationException::noEvaluatorsAvailable();
            }

            $available = array_values(array_filter(
                $pool,
                static fn (int $evaluatorId): bool => ! in_array($evaluatorId, $existing, true),
            ));

            if (count($available) < $needed) {
                throw InvalidAllocationException::insufficientEvaluators(
                    $submission->submissionId,
                    $needed,
                    count($available),
                );
            }

            $pending[] = [
                'submission' => $submission,
                'needed' => $needed,
                'available' => $available,
            ];
        }

        usort(
            $pending,
            static fn (array $a, array $b): int => (count($a['available']) <=> count($b['available']))
                ?: ($a['submission']->submissionId <=> $b['submission']->submissionId),
        );

        $planned = [];

        foreach ($pending as $item) {
            $available = $item['available'];

            usort(
                $available,
                static fn (int $a, int $b): int => ($load[$a] <=> $load[$b]) ?: ($a <=> $b),
            );

            $selected = array_slice($available, 0, $item['needed']);

            foreach ($selected as $evaluatorId) {
                $load[$evaluatorId]++;
                $planned[] = new PlannedAssignment(
                    submissionId: $item['submission']->submissionId,
                    evaluatorId: $evaluatorId,
                );
            }
        }

        usort(
            $planned,
            static fn (PlannedAssignment $a, PlannedAssignment $b): int => ($a->submissionId <=> $b->submissionId)
                ?: ($a->evaluatorId <=> $b->evaluatorId),
        );

        return $planned;
    }
}
