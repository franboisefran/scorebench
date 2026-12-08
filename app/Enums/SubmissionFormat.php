<?php

declare(strict_types=1);

namespace App\Enums;

enum SubmissionFormat: string
{
    case REPOSITORY = 'repository';
    case ARCHIVE = 'archive';
    case BOTH = 'both';

    public function label(): string
    {
        return match ($this) {
            self::REPOSITORY => 'Apenas repositório Git',
            self::ARCHIVE => 'Apenas arquivo .zip',
            self::BOTH => 'Repositório Git ou arquivo .zip',
        };
    }

    public function allowsRepository(): bool
    {
        return $this === self::REPOSITORY || $this === self::BOTH;
    }

    public function allowsArchive(): bool
    {
        return $this === self::ARCHIVE || $this === self::BOTH;
    }
}
