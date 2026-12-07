<?php

declare(strict_types=1);

use App\Domain\Evaluation\Data\CompletedEvaluation;
use App\Domain\Evaluation\Data\RankingSubmission;
use App\Domain\Evaluation\Services\RankingCalculator;

it('ranks submissions by highest average computed score', function (): void {
    $calculator = new RankingCalculator;

    $submissions = [
        new RankingSubmission(
            submissionId: 1,
            submittedAt: new DateTimeImmutable('2026-12-07 10:00:00'),
            completedEvaluations: [
                new CompletedEvaluation(7.0, ['code' => 7.0, 'impact' => 7.0]),
                new CompletedEvaluation(8.0, ['code' => 8.0, 'impact' => 8.0]),
            ],
        ),
        new RankingSubmission(
            submissionId: 2,
            submittedAt: new DateTimeImmutable('2026-12-07 11:00:00'),
            completedEvaluations: [
                new CompletedEvaluation(9.5, ['code' => 9.0, 'impact' => 10.0]),
                new CompletedEvaluation(8.5, ['code' => 9.0, 'impact' => 8.0]),
            ],
        ),
        new RankingSubmission(
            submissionId: 3,
            submittedAt: new DateTimeImmutable('2026-12-07 09:00:00'),
            completedEvaluations: [
                new CompletedEvaluation(8.2, ['code' => 8.5, 'impact' => 7.9]),
            ],
        ),
    ];

    $ranked = $calculator->calculate($submissions, ['code', 'impact']);

    expect(array_map(fn ($r) => [$r->position, $r->submissionId, $r->finalScore], $ranked))->toBe([
        [1, 2, 9.0],
        [2, 3, 8.2],
        [3, 1, 7.5],
    ])
        ->and($ranked[0]->completedEvaluationsCount)->toBe(2)
        ->and($ranked[0]->criterionAverages)->toBe(['code' => 9.0, 'impact' => 9.0]);
});

it('breaks ties using criteria averages in configured sort order', function (): void {
    $calculator = new RankingCalculator;

    $submissions = [
        new RankingSubmission(
            submissionId: 1,
            submittedAt: new DateTimeImmutable('2026-12-07 09:00:00'),
            completedEvaluations: [
                new CompletedEvaluation(8.0, ['architecture' => 7.0, 'code' => 9.0]),
            ],
        ),
        new RankingSubmission(
            submissionId: 2,
            submittedAt: new DateTimeImmutable('2026-12-07 12:00:00'),
            completedEvaluations: [
                new CompletedEvaluation(8.0, ['architecture' => 9.0, 'code' => 7.0]),
            ],
        ),
    ];

    $ranked = $calculator->calculate($submissions, ['architecture', 'code']);

    expect(array_map(fn ($r) => [$r->position, $r->submissionId], $ranked))->toBe([
        [1, 2],
        [2, 1],
    ]);
});

it('falls through to subsequent criteria when earlier criteria are tied', function (): void {
    $calculator = new RankingCalculator;

    $submissions = [
        new RankingSubmission(
            submissionId: 1,
            submittedAt: new DateTimeImmutable('2026-12-07 09:00:00'),
            completedEvaluations: [
                new CompletedEvaluation(8.0, ['architecture' => 8.0, 'tests' => 7.5, 'docs' => 8.5]),
            ],
        ),
        new RankingSubmission(
            submissionId: 2,
            submittedAt: new DateTimeImmutable('2026-12-07 10:00:00'),
            completedEvaluations: [
                new CompletedEvaluation(8.0, ['architecture' => 8.0, 'tests' => 8.5, 'docs' => 7.5]),
            ],
        ),
    ];

    $ranked = $calculator->calculate($submissions, ['architecture', 'tests', 'docs']);

    expect(array_map(fn ($r) => [$r->position, $r->submissionId], $ranked))->toBe([
        [1, 2],
        [2, 1],
    ]);
});

it('breaks ties by earliest submission timestamp when scores and criteria are identical', function (): void {
    $calculator = new RankingCalculator;

    $submissions = [
        new RankingSubmission(
            submissionId: 1,
            submittedAt: new DateTimeImmutable('2026-12-07 10:30:00'),
            completedEvaluations: [
                new CompletedEvaluation(8.5, ['code' => 8.5]),
            ],
        ),
        new RankingSubmission(
            submissionId: 2,
            submittedAt: new DateTimeImmutable('2026-12-07 10:15:00'),
            completedEvaluations: [
                new CompletedEvaluation(8.5, ['code' => 8.5]),
            ],
        ),
    ];

    $ranked = $calculator->calculate($submissions, ['code']);

    expect(array_map(fn ($r) => [$r->position, $r->submissionId], $ranked))->toBe([
        [1, 2],
        [2, 1],
    ]);
});

it('breaks ties deterministically by lowest submission id when timestamps are also identical', function (): void {
    $calculator = new RankingCalculator;
    $sameTime = new DateTimeImmutable('2026-12-07 10:00:00');

    $submissions = [
        new RankingSubmission(
            submissionId: 42,
            submittedAt: $sameTime,
            completedEvaluations: [new CompletedEvaluation(8.5, ['code' => 8.5])],
        ),
        new RankingSubmission(
            submissionId: 15,
            submittedAt: $sameTime,
            completedEvaluations: [new CompletedEvaluation(8.5, ['code' => 8.5])],
        ),
    ];

    $ranked = $calculator->calculate($submissions, ['code']);

    expect(array_map(fn ($r) => [$r->position, $r->submissionId], $ranked))->toBe([
        [1, 15],
        [2, 42],
    ]);
});

it('places unevaluated submissions at the end with null position and score', function (): void {
    $calculator = new RankingCalculator;

    $submissions = [
        new RankingSubmission(
            submissionId: 10,
            submittedAt: new DateTimeImmutable('2026-12-07 12:00:00'),
            completedEvaluations: [],
        ),
        new RankingSubmission(
            submissionId: 20,
            submittedAt: new DateTimeImmutable('2026-12-07 11:00:00'),
            completedEvaluations: [new CompletedEvaluation(7.0, ['code' => 7.0])],
        ),
        new RankingSubmission(
            submissionId: 30,
            submittedAt: new DateTimeImmutable('2026-12-07 09:00:00'),
            completedEvaluations: [],
        ),
    ];

    $ranked = $calculator->calculate($submissions, ['code']);

    expect(array_map(fn ($r) => [$r->position, $r->submissionId, $r->finalScore], $ranked))->toBe([
        [1, 20, 7.0],
        [null, 30, null],
        [null, 10, null],
    ])
        ->and($ranked[1]->completedEvaluationsCount)->toBe(0)
        ->and($ranked[1]->criterionAverages)->toBe([]);
});

it('rounds final score and criterion averages to four decimal places', function (): void {
    $calculator = new RankingCalculator;

    $submissions = [
        new RankingSubmission(
            submissionId: 1,
            submittedAt: new DateTimeImmutable('2026-12-07 10:00:00'),
            completedEvaluations: [
                new CompletedEvaluation(10.0, ['code' => 10.0]),
                new CompletedEvaluation(10.0, ['code' => 10.0]),
                new CompletedEvaluation(0.0, ['code' => 0.0]),
            ],
        ),
    ];

    $ranked = $calculator->calculate($submissions, ['code']);

    expect($ranked[0]->finalScore)->toBe(6.6667)
        ->and($ranked[0]->criterionAverages)->toBe(['code' => 6.6667]);
});

it('treats floating point equivalent sums as ties using four decimal precision', function (): void {
    $calculator = new RankingCalculator;

    $submissions = [
        new RankingSubmission(
            submissionId: 1,
            submittedAt: new DateTimeImmutable('2026-12-07 10:30:00'),
            completedEvaluations: [new CompletedEvaluation(0.1 + 0.2, ['code' => 0.1 + 0.2])],
        ),
        new RankingSubmission(
            submissionId: 2,
            submittedAt: new DateTimeImmutable('2026-12-07 10:00:00'),
            completedEvaluations: [new CompletedEvaluation(0.3, ['code' => 0.3])],
        ),
    ];

    $ranked = $calculator->calculate($submissions, ['code']);

    expect($ranked[0]->submissionId)->toBe(2)
        ->and($ranked[1]->submissionId)->toBe(1);
});

it('returns an empty list when there are no submissions', function (): void {
    $calculator = new RankingCalculator;

    expect($calculator->calculate([], ['code', 'impact']))->toBe([]);
});
