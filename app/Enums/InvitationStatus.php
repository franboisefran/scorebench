<?php

declare(strict_types=1);

namespace App\Enums;

enum InvitationStatus: string
{
    case PENDING = 'pending';
    case ACCEPTED = 'accepted';
    case DECLINED = 'declined';
    case REVOKED = 'revoked';
    case EXPIRED = 'expired';

    public function label(): string
    {
        return match ($this) {
            self::PENDING => 'Pendente',
            self::ACCEPTED => 'Aceito',
            self::DECLINED => 'Recusado',
            self::REVOKED => 'Cancelado',
            self::EXPIRED => 'Expirado',
        };
    }
}
