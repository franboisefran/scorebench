<?php

declare(strict_types=1);

namespace App\Domain\Evaluation\Data;

final readonly class PlannedAssignment
{
    public function __construct(
        public int $submissionId,
        public int $evaluatorId,
    ) {}
}
