<?php

declare(strict_types=1);

namespace App\Domain\Evaluation\Exceptions;

use DomainException;

final class InvalidAllocationException extends DomainException
{
    public static function invalidEvaluatorsPerSubmission(): self
    {
        return new self('O número de avaliadores por submissão deve ser maior ou igual a 1');
    }

    public static function noEvaluatorsAvailable(): self
    {
        return new self('Não há avaliadores disponíveis para alocação');
    }

    public static function insufficientEvaluators(int $submissionId, int $needed, int $available): self
    {
        return new self(
            "Submissão #{$submissionId} precisa de {$needed} avaliador(es), mas há apenas {$available} disponível(is)"
        );
    }
}
