import { RoleBadge } from '@/components/scorebench/status-badge';
import { type UserRole } from '@/types/scorebench';
import { Link } from '@inertiajs/react';
import { ArrowUpRight, Check, Copy, ShieldCheck, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ROLE_AVATAR_BG, formatDateTime, getActivityMetrics, type ManagedUserItem, type RoleOption } from './types';

interface UserDetailModalProps {
    user: ManagedUserItem | null;
    roleOptions: RoleOption[];
    currentUserId: number | undefined;
    updatingUserId: number | null;
    deletingUserId: number | null;
    suspendEscape: boolean;
    onClose: () => void;
    onRoleChange: (userId: number, newRole: UserRole) => void;
    onRequestDelete: (user: ManagedUserItem) => void;
}

export function UserDetailModal({
    user,
    roleOptions,
    currentUserId,
    updatingUserId,
    deletingUserId,
    suspendEscape,
    onClose,
    onRoleChange,
    onRequestDelete,
}: UserDetailModalProps) {
    const [copiedEmail, setCopiedEmail] = useState<string | null>(null);

    useEffect(() => {
        if (!user || suspendEscape) {
            return;
        }

        function handleKeyDown(event: KeyboardEvent): void {
            if (event.key !== 'Escape') {
                return;
            }

            setCopiedEmail(null);
            onClose();
        }

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [user, suspendEscape, onClose]);

    if (!user) {
        return null;
    }

    const isCurrentUser = user.id === currentUserId;
    const isCopied = copiedEmail === user.email;
    const activityMetrics = getActivityMetrics(user);
    const profileHref = isCurrentUser ? '/profile' : `/profiles/${user.id}`;

    function handleClose(): void {
        setCopiedEmail(null);
        onClose();
    }

    async function handleCopyEmail(email: string): Promise<void> {
        await navigator.clipboard.writeText(email);
        setCopiedEmail(email);
        window.setTimeout(() => setCopiedEmail((current) => (current === email ? null : current)), 2000);
    }

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="user-detail-modal-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
            onClick={(event) => {
                if (event.target === event.currentTarget) {
                    handleClose();
                }
            }}
        >
            <div className="nb-card max-h-[90vh] w-full max-w-lg overflow-y-auto p-0">
                <div className="nb-topbar">
                    <span className="font-mono text-[11px] font-black tracking-widest uppercase opacity-75">
                        SCOREBENCH // CONTA #{user.id}
                    </span>
                    <button
                        type="button"
                        onClick={handleClose}
                        aria-label="Fechar"
                        className="cursor-pointer rounded-xs p-0.5 opacity-70 hover:opacity-100"
                    >
                        <X className="size-4" />
                    </button>
                </div>

                <div className="flex flex-col gap-5 p-5">
                    {/* Identificação */}
                    <div className="flex items-start gap-3.5">
                        <div
                            className={`flex size-12 shrink-0 items-center justify-center rounded-sm border-2 border-black font-mono text-base font-black text-neutral-950 ${ROLE_AVATAR_BG[user.role]}`}
                        >
                            {user.name.slice(0, 1).toUpperCase()}
                        </div>

                        <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                                <h2 id="user-detail-modal-title" className="truncate text-lg font-black tracking-tight">
                                    {user.name}
                                </h2>
                                {isCurrentUser && <span className="font-mono text-[10px] font-bold uppercase opacity-60">(você)</span>}
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                                <RoleBadge role={user.role} label={user.role_label} />

                                {user.email_verified_at ? (
                                    <span className="inline-flex items-center gap-1 rounded-sm border border-black bg-lime-200 px-2 py-0.5 font-mono text-[10px] font-black text-neutral-950 uppercase">
                                        <ShieldCheck className="size-3" />
                                        E-mail verificado
                                    </span>
                                ) : (
                                    <span className="inline-flex items-center rounded-sm border border-black bg-amber-200 px-2 py-0.5 font-mono text-[10px] font-black text-neutral-950 uppercase">
                                        Verificação pendente
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Dados da conta */}
                    <div className="grid gap-2.5 sm:grid-cols-2">
                        <div className="rounded-sm border-2 border-black/20 bg-[#faf7f0] p-3 sm:col-span-2 dark:border-white/20 dark:bg-neutral-900">
                            <div className="flex items-center justify-between gap-2">
                                <p className="font-mono text-[10px] font-bold tracking-wider uppercase opacity-60">E-mail</p>
                                <button
                                    type="button"
                                    onClick={() => handleCopyEmail(user.email)}
                                    className="inline-flex cursor-pointer items-center gap-1 rounded-sm border border-black bg-white px-1.5 py-0.5 text-[10px] font-extrabold text-neutral-950 hover:bg-neutral-100"
                                >
                                    {isCopied ? (
                                        <>
                                            <Check className="size-3" />
                                            Copiado
                                        </>
                                    ) : (
                                        <>
                                            <Copy className="size-3" />
                                            Copiar
                                        </>
                                    )}
                                </button>
                            </div>
                            <p className="mt-1 truncate font-mono text-xs font-bold">{user.email}</p>
                        </div>

                        <div className="rounded-sm border-2 border-black/20 bg-[#faf7f0] p-3 dark:border-white/20 dark:bg-neutral-900">
                            <p className="font-mono text-[10px] font-bold tracking-wider uppercase opacity-60">Cadastrado em</p>
                            <p className="mt-1 font-mono text-xs font-bold">{formatDateTime(user.created_at)}</p>
                        </div>

                        <div className="rounded-sm border-2 border-black/20 bg-[#faf7f0] p-3 dark:border-white/20 dark:bg-neutral-900">
                            <p className="font-mono text-[10px] font-bold tracking-wider uppercase opacity-60">Última atualização</p>
                            <p className="mt-1 font-mono text-xs font-bold">{formatDateTime(user.updated_at)}</p>
                        </div>
                    </div>

                    {/* Atividade no sistema */}
                    <div className="space-y-2">
                        <p className="font-mono text-[10px] font-black tracking-widest uppercase opacity-65">Atividade na plataforma</p>

                        <div className={`grid gap-2.5 ${activityMetrics.length === 1 ? 'grid-cols-1' : 'grid-cols-2'}`}>
                            {activityMetrics.map((metric) => (
                                <div
                                    key={metric.label}
                                    className="rounded-sm border-2 border-black bg-white p-3 dark:border-neutral-700 dark:bg-neutral-950"
                                >
                                    <p className="font-mono text-[10px] font-bold uppercase opacity-60">{metric.label}</p>
                                    <p className="mt-1 font-mono text-xl font-black">{metric.value}</p>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Alteração rápida de perfil */}
                    <div className="flex flex-col gap-1.5 border-t border-black/15 pt-4 dark:border-white/15">
                        <label htmlFor="detail-role" className="text-xs font-extrabold uppercase">
                            Perfil de acesso
                        </label>
                        <select
                            id="detail-role"
                            className="nb-input py-1.5 text-xs font-bold disabled:opacity-50"
                            value={user.role}
                            disabled={isCurrentUser || updatingUserId === user.id}
                            onChange={(e) => onRoleChange(user.id, e.target.value as UserRole)}
                        >
                            {roleOptions.map((option) => (
                                <option key={option.value} value={option.value}>
                                    {option.label}
                                </option>
                            ))}
                        </select>
                        {isCurrentUser && <p className="text-[11px] opacity-65">Você não pode alterar o próprio perfil de acesso.</p>}
                    </div>

                    {user.role !== 'admin' && !isCurrentUser && user.delete_blocked_reason && (
                        <p className="rounded-sm border border-black/20 bg-[#faf7f0] px-3 py-2 text-[11px] font-semibold opacity-80 dark:border-white/20 dark:bg-neutral-900">
                            Exclusão indisponível: {user.delete_blocked_reason.toLowerCase()}.
                        </p>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-black/15 pt-3 dark:border-white/15">
                        {user.role !== 'admin' && !isCurrentUser ? (
                            <button
                                type="button"
                                disabled={!user.can_delete || deletingUserId === user.id}
                                title={user.delete_blocked_reason ?? 'Excluir usuário'}
                                onClick={() => onRequestDelete(user)}
                                className="nb-btn nb-btn-danger text-xs disabled:opacity-40"
                            >
                                <Trash2 className="size-3.5" />
                                Excluir usuário
                            </button>
                        ) : (
                            <span />
                        )}

                        <div className="flex items-center gap-2">
                            <Link href={profileHref} prefetch className="nb-btn nb-btn-primary text-xs">
                                Ver perfil
                                <ArrowUpRight className="size-3.5" />
                            </Link>

                            <button type="button" onClick={handleClose} className="nb-btn nb-btn-secondary text-xs">
                                Fechar
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}