<?php

declare(strict_types=1);

namespace App\Enums;

enum HomologationStatus: string
{
    case PENDING = 'pending';
    case APPROVED = 'approved';
    case REJECTED = 'rejected';

    public function label(): string
    {
        return match ($this) {
            self::PENDING => 'Pendente',
            self::APPROVED => 'Homologada',
            self::REJECTED => 'Indeferida',
        };
    }
}
