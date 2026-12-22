<?php

declare(strict_types=1);

namespace App\Domain\Evaluation\Exceptions;

use App\Enums\UserRole;
use DomainException;

final class InvitationException extends DomainException
{
    public static function onlyAdminCanInvite(): self
    {
        return new self('Apenas administradores podem enviar convites de avaliador');
    }

    public static function challengeClosed(): self
    {
        return new self('Não é possível convidar ou aceitar convites em um desafio encerrado');
    }

    public static function alreadyEvaluator(): self
    {
        return new self('Este avaliador já está confirmado na banca deste desafio');
    }

    public static function userHasIncompatibleRole(UserRole $role): self
    {
        return new self("Este e-mail já pertence a um usuário com perfil '{$role->label()}'- altere o perfil em Usuários antes de convidá-lo como avaliador");
    }

    public static function duplicatePendingInvitation(): self
    {
        return new self('Já existe um convite pendente para este e-mail neste desafio');
    }

    public static function invitationDeadlinePassed(): self
    {
        return new self('O prazo de resposta da banca já expirou. Atualize o prazo do desafio antes de enviar novos convites');
    }

    public static function invalidOrExpired(): self
    {
        return new self('Este convite é inválido, expirou ou já foi respondido');
    }

    public static function missingAccountDetails(): self
    {
        return new self('Informe seu nome e senha para concluir o cadastro como avaliador');
    }
}
