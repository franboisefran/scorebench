<?php

declare(strict_types=1);

namespace App\Enums;

enum HomologationAppealStatus: string
{
    case NONE = 'none';
    case PENDING = 'pending';
    case GRANTED = 'granted';
    case DENIED = 'denied';

    public function label(): string
    {
        return match ($this) {
            self::NONE => 'Sem recurso',
            self::PENDING => 'Recurso em análise',
            self::GRANTED => 'Recurso deferido',
            self::DENIED => 'Recurso indeferido',
        };
    }
}
