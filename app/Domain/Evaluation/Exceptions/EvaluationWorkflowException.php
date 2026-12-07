<?php

declare(strict_types=1);

namespace App\Domain\Evaluation\Exceptions;

use App\Enums\ChallengeStatus;
use DomainException;

final class EvaluationWorkflowException extends DomainException
{
    public static function challengeNotReadyForAllocation(ChallengeStatus $status): self
    {
        return new self("Não é possível alocar avaliadores em um desafio com status '{$status->label()}'");
    }

    public static function challengeNotAcceptingEvaluations(ChallengeStatus $status): self
    {
        return new self("O desafio com status '{$status->label()}' não está aceitando avaliações");
    }

    public static function assignmentAlreadyCompleted(): self
    {
        return new self('Esta avaliação já foi concluída');
    }

    public static function missingCriterionScore(string $criterionKey): self
    {
        return new self("Nota ausente para o critério '{$criterionKey}'");
    }

    public static function unknownCriterionScore(string $criterionKey): self
    {
        return new self("O critério '{$criterionKey}' não pertence a este desafio");
    }

    public static function scoreOutOfRange(string $criterionKey, float $min, float $max): self
    {
        return new self("A nota do critério '{$criterionKey}' deve estar entre {$min} e {$max}");
    }
}
