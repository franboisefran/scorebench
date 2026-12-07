<?php

declare(strict_types=1);

namespace App\Enums;

enum ChallengeStatus: string
{
    case DRAFT = 'draft';
    case OPEN = 'open';
    case EVALUATING = 'evaluating';
    case CLOSED = 'closed';

    public function label(): string
    {
        return match ($this) {
            self::DRAFT => 'Rascunho',
            self::OPEN => 'Aberto',
            self::EVALUATING => 'Em avaliação',
            self::CLOSED => 'Encerrado',
        };
    }
}
