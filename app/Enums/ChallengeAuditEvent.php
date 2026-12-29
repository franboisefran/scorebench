<?php

declare(strict_types=1);

namespace App\Enums;

enum ChallengeAuditEvent: string
{
    case CHALLENGE_CREATED = 'challenge.created';
    case CHALLENGE_CLONED = 'challenge.cloned';
    case CHALLENGE_UPDATED = 'challenge.updated';
    case AMENDMENT_PUBLISHED = 'challenge.amendment_published';
    case STATUS_CHANGED = 'challenge.status_changed';
    case CHALLENGE_CLOSED = 'challenge.closed';

    case INVITATION_SENT = 'invitation.sent';
    case INVITATION_ACCEPTED = 'invitation.accepted';
    case INVITATION_DECLINED = 'invitation.declined';
    case INVITATION_REVOKED = 'invitation.revoked';
    case INVITATION_EXPIRED = 'invitation.expired';

    case HOMOLOGATION_APPROVED = 'homologation.approved';
    case HOMOLOGATION_REJECTED = 'homologation.rejected';
    case HOMOLOGATION_REVERTED = 'homologation.reverted';
    case HOMOLOGATION_BATCH_APPROVED = 'homologation.batch_approved';
    case APPEAL_RESOLVED = 'appeal.resolved';

    case ALLOCATION_AUTO_RUN = 'allocation.auto_run';
    case ALLOCATION_ASSIGNED = 'allocation.assigned';
    case ALLOCATION_REASSIGNED = 'allocation.reassigned';
    case ALLOCATION_REMOVED = 'allocation.removed';

    public function category(): ChallengeAuditCategory
    {
        return match ($this) {
            self::CHALLENGE_CREATED,
            self::CHALLENGE_CLONED,
            self::STATUS_CHANGED,
            self::CHALLENGE_CLOSED => ChallengeAuditCategory::LIFECYCLE,

            self::CHALLENGE_UPDATED,
            self::AMENDMENT_PUBLISHED => ChallengeAuditCategory::GOVERNANCE,

            self::INVITATION_SENT,
            self::INVITATION_ACCEPTED,
            self::INVITATION_DECLINED,
            self::INVITATION_REVOKED,
            self::INVITATION_EXPIRED => ChallengeAuditCategory::BOARD,

            self::HOMOLOGATION_APPROVED,
            self::HOMOLOGATION_REJECTED,
            self::HOMOLOGATION_REVERTED,
            self::HOMOLOGATION_BATCH_APPROVED,
            self::APPEAL_RESOLVED => ChallengeAuditCategory::HOMOLOGATION,

            self::ALLOCATION_AUTO_RUN,
            self::ALLOCATION_ASSIGNED,
            self::ALLOCATION_REASSIGNED,
            self::ALLOCATION_REMOVED => ChallengeAuditCategory::ALLOCATION,
        };
    }

    public function label(): string
    {
        return match ($this) {
            self::CHALLENGE_CREATED => 'Desafio criado',
            self::CHALLENGE_CLONED => 'Desafio clonado',
            self::CHALLENGE_UPDATED => 'Edital atualizado',
            self::AMENDMENT_PUBLISHED => 'Retificação publicada',
            self::STATUS_CHANGED => 'Status alterado',
            self::CHALLENGE_CLOSED => 'Desafio encerrado',
            self::INVITATION_SENT => 'Convite enviado',
            self::INVITATION_ACCEPTED => 'Convite aceito',
            self::INVITATION_DECLINED => 'Convite recusado',
            self::INVITATION_REVOKED => 'Convite cancelado',
            self::INVITATION_EXPIRED => 'Convites expirados',
            self::HOMOLOGATION_APPROVED => 'Submissão homologada',
            self::HOMOLOGATION_REJECTED => 'Submissão indeferida',
            self::HOMOLOGATION_REVERTED => 'Homologação revertida',
            self::HOMOLOGATION_BATCH_APPROVED => 'Homologação em lote',
            self::APPEAL_RESOLVED => 'Recurso decidido',
            self::ALLOCATION_AUTO_RUN => 'Alocação automática',
            self::ALLOCATION_ASSIGNED => 'Avaliador alocado',
            self::ALLOCATION_REASSIGNED => 'Avaliação reatribuída',
            self::ALLOCATION_REMOVED => 'Alocação removida',
        };
    }
}
