<?php

declare(strict_types=1);

namespace App\Enums;

enum UserRole: string
{
    case ADMIN = 'admin';
    case EVALUATOR = 'evaluator';
    case CANDIDATE = 'candidate';

    public function label(): string
    {
        return match ($this) {
            self::ADMIN => 'Administrador',
            self::EVALUATOR => 'Avaliador',
            self::CANDIDATE => 'Candidato',
        };
    }
}
