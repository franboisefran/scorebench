<?php

declare(strict_types=1);

namespace App\Domain\Evaluation\Data;

final readonly class CompletedEvaluation
{
    /**
     * @param  array<string, float>  $criterionScores
     */
    public function __construct(
        public float $computedScore,
        public array $criterionScores = [],
    ) {}
}
