<?php

declare(strict_types=1);

namespace App\Enums;

enum ChallengeDifficulty: string
{
    case BEGINNER = 'beginner';
    case INTERMEDIATE = 'intermediate';
    case ADVANCED = 'advanced';

    public function label(): string
    {
        return match ($this) {
            self::BEGINNER => 'Iniciante',
            self::INTERMEDIATE => 'Intermediário',
            self::ADVANCED => 'Avançado',
        };
    }
}
