<?php

declare(strict_types=1);

namespace App\Domain\Evaluation\Data;

final readonly class AllocationSubmission
{
    /**
     * @param  list<int>  $existingEvaluatorIds
     */
    public function __construct(
        public int $submissionId,
        public array $existingEvaluatorIds = [],
    ) {}
}
