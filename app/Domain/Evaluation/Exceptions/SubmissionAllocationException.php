<?php

declare(strict_types=1);

namespace App\Domain\Evaluation\Exceptions;

use App\Enums\ChallengeStatus;
use DomainException;

final class SubmissionAllocationException extends DomainException
{
    public static function challengeNotAllocatable(ChallengeStatus $status): self
    {
        return new self(sprintf(
            'A alocação manual só é permitida em desafios abertos ou em avaliação (status atual: %s)',
            $status->label(),
        ));
    }

    public static function submissionNotHomologated(): self
    {
        return new self('Apenas submissões homologadas podem receber avaliadores');
    }

    public static function evaluatorNotInBoard(): self
    {
        return new self('O usuário selecionado precisa ser um avaliador confirmado na banca deste desafio');
    }

    public static function evaluatorIsCandidate(): self
    {
        return new self('Um avaliador não pode ser alocado para corrigir a própria submissão');
    }

    public static function evaluatorAlreadyAssigned(): self
    {
        return new self('Este avaliador já está alocado para esta submissão');
    }

    public static function assignmentAlreadyCompleted(): self
    {
        return new self('Avaliações já concluídas não podem ser alteradas ou removidas');
    }
}
