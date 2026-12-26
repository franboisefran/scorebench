<?php

declare(strict_types=1);

namespace App\Enums;

enum HomologationEventAction: string
{
    case APPROVED = 'approved';
    case REJECTED_WITH_APPEAL = 'rejected_with_appeal';
    case REJECTED_WITH_RESUBMISSION = 'rejected_with_resubmission';
    case REJECTED_DEFINITIVE = 'rejected_definitive';
    case APPEAL_SUBMITTED = 'appeal_submitted';
    case APPEAL_GRANTED = 'appeal_granted';
    case APPEAL_DENIED = 'appeal_denied';
    case REVERTED_TO_APPROVED = 'reverted_to_approved';
    case REVERTED_TO_REJECTED = 'reverted_to_rejected';

    public function label(): string
    {
        return match ($this) {
            self::APPROVED => 'Homologada',
            self::REJECTED_WITH_APPEAL => 'Indeferida com direito a recurso',
            self::REJECTED_WITH_RESUBMISSION => 'Indeferida com ajuste autorizado',
            self::REJECTED_DEFINITIVE => 'Indeferimento definitivo',
            self::APPEAL_SUBMITTED => 'Recurso interposto pelo candidato',
            self::APPEAL_GRANTED => 'Recurso deferido — submissão homologada',
            self::APPEAL_DENIED => 'Recurso indeferido — indeferimento mantido',
            self::REVERTED_TO_APPROVED => 'Decisão revertida para homologada',
            self::REVERTED_TO_REJECTED => 'Decisão revertida para indeferida',
        };
    }
}
