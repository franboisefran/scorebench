<?php

declare(strict_types=1);

namespace App\Domain\Evaluation\Exceptions;

use App\Enums\ChallengeStatus;
use Carbon\CarbonInterface;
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
            "Ainda há {$pendingCount} convite(s) pendente(s) aguardando resposta da banca! Aguarde a resposta, o vencimento do prazo ou cancele os convites pendentes antes de abrir o desafio"
        );
    }

    public static function insufficientConfirmedEvaluatorsToOpen(int $confirmed, int $required): self
    {
        return new self(
            "A banca precisa de pelo menos {$required} avaliador(es) confirmado(s) para abrir o desafio (atualmente há {$confirmed})!"
        );
    }

    public static function cannotDeleteActiveChallenge(ChallengeStatus $status): self
    {
        return new self(
            "Desafios com status '{$status->label()}' não podem ser excluídos! Encerre o desafio primeiro caso precise interromper o ciclo"
        );
    }

    public static function closedChallengeDeletionCooldown(CarbonInterface $availableAt): self
    {
        $formatted = $availableAt->timezone('America/Sao_Paulo')->format('d/m/Y \à\s H:i');

        return new self(
            "Desafios encerrados só podem ser excluídos após o período de retenção (liberado em {$formatted})!"
        );
    }

    public static function invalidConfirmationSlug(): self
    {
        return new self('O identificador (slug) digitado não corresponde a este desafio');
    }

    public static function onlyCandidateCanEnroll(): self
    {
        return new self('Apenas candidatos podem se inscrever em desafios!');
    }

    public static function challengeNotOpenForEnrollment(ChallengeStatus $status): self
    {
        return new self("O desafio com status '{$status->label()}' não está aberto para inscrições!");
    }

    public static function enrollmentDeadlinePassed(): self
    {
        return new self('O prazo de inscrições e submissões deste desafio já foi encerrado!');
    }

    public static function candidateNotEnrolled(): self
    {
        return new self('Você precisa se inscrever no desafio antes de enviar uma submissão!');
    }

    public static function cannotCancelEnrollmentAfterSubmission(): self
    {
        return new self('Não é possível cancelar a inscrição após enviar uma submissão!');
    }

    public static function cannotCancelEnrollmentInStatus(ChallengeStatus $status): self
    {
        return new self("Não é possível cancelar a inscrição enquanto o desafio estiver '{$status->label()}'!");
    }

    public static function amendmentReasonRequired(): self
    {
        return new self('Informe a justificativa da retificação para registrar as alterações públicas do edital!');
    }
}
