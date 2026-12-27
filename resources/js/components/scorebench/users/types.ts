import { type UserRole } from '@/types/scorebench';

export interface ManagedUserStats {
    created_challenges_count: number;
    assigned_challenges_count: number;
    submissions_count: number;
    evaluation_assignments_count: number;
}

export interface ManagedUserItem {
    id: number;
    name: string;
    email: string;
    role: UserRole;
    role_label: string;
    email_verified_at: string | null;
    created_at: string | null;
    updated_at: string | null;
    can_delete: boolean;
    delete_blocked_reason: string | null;
    stats: ManagedUserStats;
}

export interface RoleOption {
    value: UserRole;
    label: string;
}

export const ROLE_AVATAR_BG: Record<UserRole, string> = {
    admin: 'bg-rose-200',
    evaluator: 'bg-sky-200',
    candidate: 'bg-amber-200',
};

export function formatDateTime(iso: string | null): string {
    if (!iso) {
        return '—';
    }

    return new Intl.DateTimeFormat('pt-BR', {
        dateStyle: 'short',
        timeStyle: 'short',
    }).format(new Date(iso));
}

export function getActivityMetrics(user: ManagedUserItem): Array<{ label: string; value: number }> {
    const { stats } = user;

    if (user.role === 'admin') {
        return [{ label: 'Desafios criados', value: stats.created_challenges_count }];
    }

    if (user.role === 'evaluator') {
        return [
            { label: 'Bancas vinculadas', value: stats.assigned_challenges_count },
            { label: 'Alocações de avaliação', value: stats.evaluation_assignments_count },
        ];
    }

    return [{ label: 'Entregas enviadas', value: stats.submissions_count }];
}