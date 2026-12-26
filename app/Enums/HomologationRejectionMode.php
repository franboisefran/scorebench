<?php

declare(strict_types=1);

namespace App\Enums;

enum HomologationRejectionMode: string
{
    case WITH_APPEAL = 'with_appeal';
    case WITH_RESUBMISSION = 'with_resubmission';
    case DEFINITIVE = 'definitive';

    public function label(): string
    {
        return match ($this) {
            self::WITH_APPEAL => 'Indeferir com recurso (entrega congelada)',
            self::WITH_RESUBMISSION => 'Indeferir com autorização de ajuste',
            self::DEFINITIVE => 'Indeferimento definitivo (sem recurso)',
        };
    }
}
