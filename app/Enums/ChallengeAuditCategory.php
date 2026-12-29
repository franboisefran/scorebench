<?php

declare(strict_types=1);

namespace App\Enums;

enum ChallengeAuditCategory: string
{
    case LIFECYCLE = 'lifecycle';
    case GOVERNANCE = 'governance';
    case BOARD = 'board';
    case HOMOLOGATION = 'homologation';
    case ALLOCATION = 'allocation';

    public function label(): string
    {
        return match ($this) {
            self::LIFECYCLE => 'Ciclo de vida',
            self::GOVERNANCE => 'Edital e retificações',
            self::BOARD => 'Banca e convites',
            self::HOMOLOGATION => 'Homologação e recursos',
            self::ALLOCATION => 'Alocação da banca',
        };
    }

    /**
     * @return list<string>
     */
    public static function values(): array
    {
        return array_map(static fn (self $case): string => $case->value, self::cases());
    }
}
