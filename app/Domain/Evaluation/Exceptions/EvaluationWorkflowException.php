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

    public static function pendingHomologationExists(int $count): self
    {
        return new self(
            "Ainda há {$count} submissão(ões) aguardando homologação - homologue ou indefira todas antes de alocar avaliadores"
        );
    }

    public static function challengeNotAcceptingHomologation(ChallengeStatus $status): self
    {
        return new self("Não é possível alterar a homologação em um desafio com status '{$status->label()}'");
    }

    public static function cannotHomologateEvaluatedSubmission(): self
    {
        return new self('Esta submissão já possui avaliação concluída e não pode mais ter a homologação alterada');
    }

    public static function homologationRejectionRequiresNotes(): self
    {
        return new self('Informe a justificativa ao indeferir uma submissão');
    }

    public static function noSubmissionsToAllocate(): self
    {
        return new self('Ainda não há submissões recebidas neste desafio para alocar avaliadores');
    }

    public static function noApprovedSubmissionsToAllocate(): self
    {
        return new self('Não há submissões homologadas disponíveis para alocar avaliadores');
    }

    public static function pendingAppealsExist(int $count): self
    {
        return new self(
            "Ainda há {$count} recurso(s) de homologação aguardando análise. Julgue todos os recursos antes de alocar avaliadores"
        );
    }

    public static function reversionRequiresNotes(): self
    {
        return new self('Informe a justificativa para reverter a decisão de homologação');
    }

    public static function pendingAppealBlocksDirectHomologation(): self
    {
        return new self('Esta submissão possui um recurso pendente — utilize a opção "Analisar recurso" para registrar a decisão');
    }

    public static function appealNotAllowed(): self
    {
        return new self('Esta submissão não está habilitada para interposição de recurso');
    }

    public static function appealAlreadySubmitted(): self
    {
        return new self('Já existe um recurso registrado para esta submissão');
    }

    public static function appealDeadlinePassed(): self
    {
        return new self('O prazo para interposição de recurso já foi encerrado');
    }

    public static function appealChallengeNotOpen(): self
    {
        return new self('Recursos só podem ser enviados enquanto o desafio estiver aberto');
    }

    public static function appealReasonRequired(): self
    {
        return new self('Informe a justificativa do recurso');
    }

    public static function noPendingAppealToResolve(): self
    {
        return new self('Não há recurso pendente de análise para esta submissão');
    }

    public static function appealDenialRequiresNotes(): self
    {
        return new self('Informe a justificativa ao manter o indeferimento do recurso');
    }

    public static function resubmissionRequiresDeliveryArtifact(): self
    {
        return new self('A entrega precisa manter ao menos a URL do repositório ou um arquivo .zip');
    }

    public static function cannotRevertDefinitiveRejection(): self
    {
        return new self('Esta submissão possui indeferimento definitivo e não pode mais ser revertida');
    }

    public static function cannotModifyApprovedSubmission(): self
    {
        return new self('Esta submissão já foi homologada e não pode mais ter o status alterado');
    }
}
