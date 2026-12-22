<?php

declare(strict_types=1);

namespace App\Domain\Evaluation\Exceptions;

use App\Enums\ChallengeStatus;
use DomainException;

final class ChallengeException extends DomainException
{
    public static function emptyCriteria(): self
    {
        return new self('O desafio precisa ter pelo menos um critério de avaliação!');
    }

    public static function invalidCriterionKey(string $key): self
    {
        return new self("A chave de critério '{$key}' deve conter apenas letras, números e underline, sem iniciar com número!");
    }

    public static function duplicateCriterionKey(string $key): self
    {
        return new self("A chave de critério '{$key}' está duplicada neste desafio!");
    }

    public static function invalidCriterionRange(string $key): self
    {
        return new self("A nota mínima do critério '{$key}' deve ser menor que a nota máxima!");
    }

    public static function invalidEvaluators(): self
    {
        return new self('Todos os avaliadores vinculados precisam ter o perfil de avaliador!');
    }

    public static function onlyAdminCanCreateChallenge(): self
    {
        return new self('Apenas administradores podem criar desafios!');
    }

    public static function onlyCandidateCanSubmit(): self
    {
        return new self('Apenas candidatos podem enviar submissões!');
    }

    public static function challengeNotOpenForSubmissions(ChallengeStatus $status): self
    {
        return new self("O desafio com status '{$status->label()}' não está aceitando submissões!");
    }

    public static function candidateAlreadySubmitted(): self
    {
        return new self('Este candidato já enviou uma submissão para este desafio!');
    }

    public static function invalidStatusTransition(ChallengeStatus $from, ChallengeStatus $to): self
    {
        return new self("Não é possível alterar o status do desafio de '{$from->label()}' para '{$to->label()}'");
    }

    public static function submissionDeadlinePassed(): self
    {
        return new self('O prazo para envio de submissões deste desafio já foi encerrado!');
    }

    public static function cannotEditClosedChallenge(): self
    {
        return new self('Desafios encerrados não podem mais ser editados!');
    }

    public static function pendingInvitationsBlockOpening(int $pendingCount): self
    {
        return new self(
            "Ainda há {$pendingCount} convite(s) pendente(s) aguardando resposta da banca. Aguarde a resposta, o vencimento do prazo ou cancele os convites pendentes antes de abrir o desafio."
        );
    }

    public static function insufficientConfirmedEvaluatorsToOpen(int $confirmed, int $required): self
    {
        return new self(
            "A banca precisa de pelo menos {$required} avaliador(es) confirmado(s) para abrir o desafio (atualmente há {$confirmed})."
        );
    }
}
