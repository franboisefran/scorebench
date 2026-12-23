<?php

declare(strict_types=1);

namespace App\Domain\Evaluation\Data;

use DateTimeImmutable;

final readonly class RankedSubmission
{
    /**
     * @param  array<string, float>  $criterionAverages
     */
    public function __construct(
        public int $submissionId,
        public ?int $position,
        public ?float $finalScore,
        public int $completedEvaluationsCount,
        public array $criterionAverages,
        public DateTimeImmutable $submittedAt,
        public ?bool $passed = null,
        public float $scoreSpread = 0.0,
        public bool $hasDivergence = false,
    ) {}
}
