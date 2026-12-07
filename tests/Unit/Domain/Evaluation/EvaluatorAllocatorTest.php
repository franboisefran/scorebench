<?php

declare(strict_types=1);

use App\Domain\Evaluation\Data\AllocationSubmission;
use App\Domain\Evaluation\Data\PlannedAssignment;
use App\Domain\Evaluation\Exceptions\InvalidAllocationException;
use App\Domain\Evaluation\Services\EvaluatorAllocator;

it('distributes evaluators evenly across submissions', function (): void {
    $allocator = new EvaluatorAllocator;

    $submissions = [
        new AllocationSubmission(submissionId: 1),
        new AllocationSubmission(submissionId: 2),
        new AllocationSubmission(submissionId: 3),
    ];

    $planned = $allocator->allocate($submissions, [10, 20, 30], evaluatorsPerSubmission: 2);

    expect($planned)->toHaveCount(6);

    $loadByEvaluator = [];
    foreach ($planned as $assignment) {
        $loadByEvaluator[$assignment->evaluatorId] = ($loadByEvaluator[$assignment->evaluatorId] ?? 0) + 1;
    }

    expect($loadByEvaluator)->toBe([
        10 => 2,
        20 => 2,
        30 => 2,
    ]);
});

it('keeps workload balanced with at most one assignment difference on uneven counts', function (): void {
    $allocator = new EvaluatorAllocator;

    $submissions = [
        new AllocationSubmission(submissionId: 1),
        new AllocationSubmission(submissionId: 2),
        new AllocationSubmission(submissionId: 3),
        new AllocationSubmission(submissionId: 4),
    ];

    $planned = $allocator->allocate($submissions, [10, 20, 30], evaluatorsPerSubmission: 2);

    expect($planned)->toHaveCount(8);

    $loadByEvaluator = [];
    foreach ($planned as $assignment) {
        $loadByEvaluator[$assignment->evaluatorId] = ($loadByEvaluator[$assignment->evaluatorId] ?? 0) + 1;
    }

    expect($loadByEvaluator)->toBe([
        10 => 3,
        20 => 3,
        30 => 2,
    ]);
});

it('is idempotent when submissions already meet the target evaluator count', function (): void {
    $allocator = new EvaluatorAllocator;

    $submissions = [
        new AllocationSubmission(submissionId: 1, existingEvaluatorIds: [10, 20]),
        new AllocationSubmission(submissionId: 2, existingEvaluatorIds: [20, 30]),
    ];

    $planned = $allocator->allocate($submissions, [10, 20, 30], evaluatorsPerSubmission: 2);

    expect($planned)->toBe([]);
});

it('tops up partially assigned submissions without duplicating evaluators', function (): void {
    $allocator = new EvaluatorAllocator;

    $submissions = [
        new AllocationSubmission(submissionId: 1, existingEvaluatorIds: [10, 20]),
        new AllocationSubmission(submissionId: 2, existingEvaluatorIds: [10]),
        new AllocationSubmission(submissionId: 3, existingEvaluatorIds: []),
    ];

    $planned = $allocator->allocate($submissions, [10, 20, 30], evaluatorsPerSubmission: 2);

    expect($planned)->toEqual([
        new PlannedAssignment(submissionId: 2, evaluatorId: 30),
        new PlannedAssignment(submissionId: 3, evaluatorId: 20),
        new PlannedAssignment(submissionId: 3, evaluatorId: 30),
    ]);
});

it('returns an empty list when there are no submissions', function (): void {
    $allocator = new EvaluatorAllocator;

    expect($allocator->allocate([], [10, 20], evaluatorsPerSubmission: 2))->toBe([]);
});

it('deduplicates repeated evaluator ids in the pool', function (): void {
    $allocator = new EvaluatorAllocator;

    $submissions = [
        new AllocationSubmission(submissionId: 1),
    ];

    expect(fn () => $allocator->allocate($submissions, [10, 10, 10], evaluatorsPerSubmission: 2))
        ->toThrow(
            InvalidAllocationException::class,
            'Submissão #1 precisa de 2 avaliador(es), mas há apenas 1 disponível(is)',
        );
});

it('rejects non-positive evaluator counts per submission', function (int $count): void {
    $allocator = new EvaluatorAllocator;

    expect(fn () => $allocator->allocate([], [10, 20], evaluatorsPerSubmission: $count))
        ->toThrow(
            InvalidAllocationException::class,
            'O número de avaliadores por submissão deve ser maior ou igual a 1',
        );
})->with([0, -1]);

it('throws when no evaluators are available for pending submissions', function (): void {
    $allocator = new EvaluatorAllocator;

    $submissions = [
        new AllocationSubmission(submissionId: 1),
    ];

    expect(fn () => $allocator->allocate($submissions, [], evaluatorsPerSubmission: 1))
        ->toThrow(InvalidAllocationException::class, 'Não há avaliadores disponíveis para alocação');
});

it('throws when pool has fewer evaluators than required per submission', function (): void {
    $allocator = new EvaluatorAllocator;

    $submissions = [
        new AllocationSubmission(submissionId: 7),
    ];

    expect(fn () => $allocator->allocate($submissions, [10, 20], evaluatorsPerSubmission: 3))
        ->toThrow(
            InvalidAllocationException::class,
            'Submissão #7 precisa de 3 avaliador(es), mas há apenas 2 disponível(is)',
        );
});
