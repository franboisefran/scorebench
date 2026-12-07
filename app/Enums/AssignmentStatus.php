<?php

declare(strict_types=1);

namespace App\Enums;

enum AssignmentStatus: string
{
    case PENDING = 'pending';
    case COMPLETED = 'completed';

    public function label(): string
    {
        return match ($this) {
            self::PENDING => 'Pendente',
            self::COMPLETED => 'Concluída',
        };
    }
}
