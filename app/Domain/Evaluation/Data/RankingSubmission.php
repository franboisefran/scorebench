<?php

declare(strict_types=1);

namespace App\Domain\Evaluation\Data;

use DateTimeImmutable;

final readonly class RankingSubmission
{
    /**
     * @param  list<CompletedEvaluation>  $completedEvaluations
     */
    public function __construct(
        public int $submissionId,
        public DateTimeImmutable $submittedAt,
        public array $completedEvaluations = [],
    ) {}
}
