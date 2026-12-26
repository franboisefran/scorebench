import type { AssignmentStatus, ChallengeStatus, HomologationAppealStatus, HomologationStatus, InvitationStatus, UserRole } from '@/types/scorebench';

export const CHALLENGE_STATUS_STYLES: Record<ChallengeStatus, string> = {
    draft: 'bg-zinc-200 text-neutral-950',
    open: 'bg-emerald-200 text-neutral-950',
    evaluating: 'bg-amber-200 text-neutral-950',
    closed: 'bg-rose-200 text-neutral-950',
};

const ASSIGNMENT_STATUS_STYLES: Record<AssignmentStatus, string> = {
    pending: 'bg-orange-300 text-neutral-950',
    completed: 'bg-emerald-200 text-neutral-950',
};

const HOMOLOGATION_STATUS_STYLES: Record<HomologationStatus, string> = {
    pending: 'bg-orange-300 text-neutral-950',
    approved: 'bg-emerald-200 text-neutral-950',
    rejected: 'bg-rose-300 text-neutral-950',
};

const INVITATION_STATUS_STYLES: Record<InvitationStatus, string> = {
    pending: 'bg-orange-300 text-neutral-950',
    accepted: 'bg-emerald-200 text-neutral-950',
    declined: 'bg-rose-300 text-neutral-950',
    revoked: 'bg-zinc-200 text-neutral-950',
    expired: 'bg-zinc-200 text-neutral-950',
};

const ROLE_STYLES: Record<UserRole, string> = {
    admin: 'bg-rose-200 text-neutral-950',
    evaluator: 'bg-sky-200 text-neutral-950',
    candidate: 'bg-amber-200 text-neutral-950',
};

const APPEAL_STATUS_STYLES: Record<HomologationAppealStatus, string> = {
    none: 'bg-zinc-200 text-neutral-950',
    pending: 'bg-amber-300 text-neutral-950',
    granted: 'bg-emerald-200 text-neutral-950',
    denied: 'bg-rose-300 text-neutral-950',
};

export function ChallengeStatusBadge({ status, label }: { status: ChallengeStatus; label: string }) {
    return <span className={`nb-badge ${CHALLENGE_STATUS_STYLES[status]}`}>{label}</span>;
}

export function AssignmentStatusBadge({ status, label }: { status: AssignmentStatus; label: string }) {
    return <span className={`nb-badge ${ASSIGNMENT_STATUS_STYLES[status]}`}>{label}</span>;
}

export function HomologationStatusBadge({ status, label }: { status: HomologationStatus; label: string }) {
    return <span className={`nb-badge ${HOMOLOGATION_STATUS_STYLES[status]}`}>{label}</span>;
}

export function InvitationStatusBadge({ status, label }: { status: InvitationStatus; label: string }) {
    return <span className={`nb-badge ${INVITATION_STATUS_STYLES[status]}`}>{label}</span>;
}

export function RoleBadge({ role, label }: { role: UserRole; label: string }) {
    return <span className={`nb-badge ${ROLE_STYLES[role]}`}>{label}</span>;
}

export function AppealStatusBadge({ status, label }: { status: HomologationAppealStatus; label: string }) {
    return <span className={`nb-badge ${APPEAL_STATUS_STYLES[status]}`}>{label}</span>;
}
