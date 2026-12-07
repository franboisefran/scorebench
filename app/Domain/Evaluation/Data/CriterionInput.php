<?php

declare(strict_types=1);

namespace App\Domain\Evaluation\Data;

final readonly class CriterionInput
{
    public function __construct(
        public string $name,
        public string $key,
        public float $minScore = 0.0,
        public float $maxScore = 10.0,
        public int $sortOrder = 0,
    ) {}
}
