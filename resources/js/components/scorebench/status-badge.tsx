import type { AssignmentStatus, ChallengeStatus, UserRole } from '@/types/scorebench';

const CHALLENGE_STATUS_STYLES: Record<ChallengeStatus, string> = {
    draft: 'bg-zinc-200',
    open: 'bg-lime-300',
    evaluating: 'bg-yellow-300',
    closed: 'bg-violet-300',
};

const ASSIGNMENT_STATUS_STYLES: Record<AssignmentStatus, string> = {
    pending: 'bg-orange-300',
    completed: 'bg-emerald-300',
};

const ROLE_STYLES: Record<UserRole, string> = {
    admin: 'bg-rose-300',
    evaluator: 'bg-sky-300',
    candidate: 'bg-yellow-300',
};

export function ChallengeStatusBadge({ status, label }: { status: ChallengeStatus; label: string }) {
    return <span className={`nb-badge ${CHALLENGE_STATUS_STYLES[status]}`}>{label}</span>;
}

export function AssignmentStatusBadge({ status, label }: { status: AssignmentStatus; label: string }) {
    return <span className={`nb-badge ${ASSIGNMENT_STATUS_STYLES[status]}`}>{label}</span>;
}

export function RoleBadge({ role, label }: { role: UserRole; label: string }) {
    return <span className={`nb-badge ${ROLE_STYLES[role]}`}>{label}</span>;
}
