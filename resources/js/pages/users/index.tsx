import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import { ConfirmActionModal } from '@/components/scorebench/confirm-action-modal';
import { MetricCard } from '@/components/scorebench/metric-card';
import { PasswordRequirements, generateStrongPassword } from '@/components/scorebench/password-requirements';
import { RoleBadge } from '@/components/scorebench/status-badge';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem, type SharedData } from '@/types';
import { type UserRole } from '@/types/scorebench';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import {
    Check,
    ChevronLeft,
    ChevronRight,
    Copy,
    Eye,
    KeyRound,
    LoaderCircle,
    Plus,
    Search,
    ShieldCheck,
    Trash2,
    UserPlus,
    Users,
    X,
} from 'lucide-react';
import { type SubmitEvent, useEffect, useState } from 'react';

interface ManagedUserStats {
    created_challenges_count: number;
    assigned_challenges_count: number;
    submissions_count: number;
    evaluation_assignments_count: number;
}

interface ManagedUserItem {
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

interface RoleOption {
    value: UserRole;
    label: string;
}

interface UsersIndexProps {
    users: ManagedUserItem[];
    roleOptions: RoleOption[];
}

const breadcrumbs: BreadcrumbItem[] = [
    {
        title: 'Usuários',
        href: '/users',
    },
];

const ROLE_AVATAR_BG: Record<UserRole, string> = {
    admin: 'bg-rose-200',
    evaluator: 'bg-sky-200',
    candidate: 'bg-amber-200',
};

const USERS_PER_PAGE = 8;

function formatDateTime(iso: string | null): string {
    if (!iso) {
        return '—';
    }

    return new Intl.DateTimeFormat('pt-BR', {
        dateStyle: 'short',
        timeStyle: 'short',
    }).format(new Date(iso));
}

function getActivityMetrics(user: ManagedUserItem): Array<{ label: string; value: number }> {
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

export default function UsersIndex({ users, roleOptions }: UsersIndexProps) {
    const { auth, errors: pageErrors = {} } = usePage<SharedData & { errors?: Record<string, string> }>().props;
    const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
    const [searchQuery, setSearchQuery] = useState('');
    const [currentPage, setCurrentPage] = useState(1);
    const [updatingUserId, setUpdatingUserId] = useState<number | null>(null);
    const [deletingUserId, setDeletingUserId] = useState<number | null>(null);
    const [userToDelete, setUserToDelete] = useState<ManagedUserItem | null>(null);
    const [createModalOpen, setCreateModalOpen] = useState(false);
    const [selectedUserId, setSelectedUserId] = useState<number | null>(null);
    const selectedUser = selectedUserId !== null ? (users.find((u) => u.id === selectedUserId) ?? null) : null;
    const selectedUserMetrics = selectedUser ? getActivityMetrics(selectedUser) : [];
    const [copiedPassword, setCopiedPassword] = useState(false);
    const [copiedEmail, setCopiedEmail] = useState(false);

    const { data, setData, post, processing, errors, reset, clearErrors } = useForm<{
        name: string;
        email: string;
        role: UserRole;
        password: string;
        password_confirmation: string;
    }>({
        name: '',
        email: '',
        role: 'evaluator',
        password: '',
        password_confirmation: '',
    });

    const hasConfirmation = data.password_confirmation.length > 0;
    const passwordsMatch = data.password !== '' && data.password === data.password_confirmation;

    useEffect(() => {
        if ((!createModalOpen && selectedUserId === null) || userToDelete !== null) {
            return;
        }

        function handleKeyDown(event: KeyboardEvent): void {
            if (event.key !== 'Escape') {
                return;
            }

            if (createModalOpen && !processing) {
                setCreateModalOpen(false);
            } else if (selectedUserId !== null) {
                setSelectedUserId(null);
            }
        }

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [createModalOpen, processing, selectedUserId, userToDelete]);

    function openCreateModal(): void {
        clearErrors();
        setCopiedPassword(false);
        setCreateModalOpen(true);
    }

    function closeCreateModal(): void {
        if (processing) {
            return;
        }

        setCreateModalOpen(false);
    }

    function openDetailModal(userId: number): void {
        setCopiedEmail(false);
        setSelectedUserId(userId);
    }

    function closeDetailModal(): void {
        setSelectedUserId(null);
        setCopiedEmail(false);
    }

    function handleCreateUser(event: SubmitEvent<HTMLFormElement>): void {
        event.preventDefault();
        post('/users', {
            preserveScroll: true,
            onSuccess: () => {
                reset('name', 'email', 'password', 'password_confirmation');
                setCopiedPassword(false);
                setCreateModalOpen(false);
            },
        });
    }

    function handleGeneratePassword(): void {
        const generated = generateStrongPassword(12);
        setData((prev) => ({
            ...prev,
            password: generated,
            password_confirmation: generated,
        }));
        setCopiedPassword(false);
    }

    async function handleCopyPassword(): Promise<void> {
        if (data.password === '') {
            return;
        }

        await navigator.clipboard.writeText(data.password);
        setCopiedPassword(true);
        window.setTimeout(() => setCopiedPassword(false), 2000);
    }

    async function handleCopyEmail(email: string): Promise<void> {
        await navigator.clipboard.writeText(email);
        setCopiedEmail(true);
        window.setTimeout(() => setCopiedEmail(false), 2000);
    }

    function handleRoleChange(userId: number, newRole: UserRole): void {
        setUpdatingUserId(userId);
        router.patch(
            `/users/${userId}/role`,
            { role: newRole },
            {
                preserveScroll: true,
                onFinish: () => setUpdatingUserId(null),
            },
        );
    }

    function handleConfirmDelete(): void {
        if (!userToDelete) {
            return;
        }

        const targetId = userToDelete.id;

        router.delete(`/users/${targetId}`, {
            preserveScroll: true,
            onStart: () => setDeletingUserId(targetId),
            onSuccess: () => {
                setUserToDelete(null);
                if (selectedUserId === targetId) {
                    setSelectedUserId(null);
                }
            },
            onFinish: () => setDeletingUserId(null),
        });
    }

    function handleFilterChange(nextFilter: 'all' | UserRole): void {
        setRoleFilter(nextFilter);
        setCurrentPage(1);
    }

    function handleSearchChange(nextSearch: string): void {
        setSearchQuery(nextSearch);
        setCurrentPage(1);
    }

    const normalizedSearch = searchQuery.trim().toLowerCase();

    const filteredUsers = users.filter((user) => {
        if (roleFilter !== 'all' && user.role !== roleFilter) {
            return false;
        }

        if (normalizedSearch === '') {
            return true;
        }

        return user.name.toLowerCase().includes(normalizedSearch) || user.email.toLowerCase().includes(normalizedSearch);
    });

    const totalPages = Math.max(1, Math.ceil(filteredUsers.length / USERS_PER_PAGE));
    const safePage = Math.min(currentPage, totalPages);
    const startIndex = (safePage - 1) * USERS_PER_PAGE;
    const paginatedUsers = filteredUsers.slice(startIndex, startIndex + USERS_PER_PAGE);
    const showingFrom = filteredUsers.length === 0 ? 0 : startIndex + 1;
    const showingTo = Math.min(startIndex + USERS_PER_PAGE, filteredUsers.length);

    const counts = {
        total: users.length,
        evaluator: users.filter((u) => u.role === 'evaluator').length,
        candidate: users.filter((u) => u.role === 'candidate').length,
        admin: users.filter((u) => u.role === 'admin').length,
    };

    function countForRole(role: 'all' | UserRole): number {
        if (role === 'all') {
            return counts.total;
        }

        return counts[role];
    }

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Usuários" />

            <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-4 md:p-6">
                {/* Cabeçalho */}
                <div className="nb-card overflow-hidden p-0">
                    <div className="nb-topbar">
                        <span className="font-mono text-[11px] font-black tracking-widest uppercase opacity-75">SCOREBENCH // GESTÃO DE ACESSOS</span>
                        <span className="font-mono text-[11px] font-bold opacity-60">
                            {counts.total} {counts.total === 1 ? 'conta' : 'contas'}
                        </span>
                    </div>

                    <div className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                        <div>
                            <h1 className="text-2xl font-black tracking-tight sm:text-3xl">Usuários</h1>
                            <p className="mt-1 text-sm opacity-80">
                                Cadastre membros da banca avaliadora ou altere o perfil de acesso das contas existentes
                            </p>
                        </div>

                        <button type="button" onClick={openCreateModal} className="nb-btn nb-btn-info shrink-0 whitespace-nowrap">
                            <Plus className="size-4" />
                            Novo usuário
                        </button>
                    </div>
                </div>

                {/* Resumo */}
                <div className="grid gap-4 sm:grid-cols-3">
                    <MetricCard label="Avaliadores" value={counts.evaluator} hint="disponíveis para banca" tone="info" />
                    <MetricCard label="Candidatos" value={counts.candidate} hint="participantes" tone="warning" />
                    <MetricCard label="Administradores" value={counts.admin} hint="gestão total" tone="danger" />
                </div>

                {(pageErrors.delete || pageErrors.role) && (
                    <div className="nb-card bg-rose-200 px-4 py-3 text-xs font-bold text-neutral-950">{pageErrors.delete ?? pageErrors.role}</div>
                )}

                {/* Listagem compacta com paginação */}
                <section className="nb-card overflow-hidden p-0">
                    <div className="nb-topbar">
                        <div className="flex items-center gap-2">
                            <Users className="size-4" />
                            <h2 className="text-xs font-black tracking-wider uppercase">Contas cadastradas</h2>
                        </div>
                        <span className="font-mono text-[11px] font-bold opacity-65">
                            {filteredUsers.length} de {counts.total} encontrada(s)
                        </span>
                    </div>

                    {/* Barra de busca e filtros */}
                    <div className="flex flex-col gap-3 border-b-2 border-black/15 p-4 md:flex-row md:items-center md:justify-between dark:border-white/15">
                        <div className="flex flex-wrap gap-1.5">
                            {[{ value: 'all' as const, label: 'Todos' }, ...roleOptions].map((tab) => (
                                <button
                                    key={tab.value}
                                    type="button"
                                    onClick={() => handleFilterChange(tab.value)}
                                    className={`nb-tab px-2.5 py-1 ${roleFilter === tab.value ? 'nb-tab-active' : ''}`}
                                >
                                    <span>{tab.label}</span>
                                    <span className="font-mono text-[10px] opacity-70">{countForRole(tab.value)}</span>
                                </button>
                            ))}
                        </div>

                        <div className="relative w-full md:w-72">
                            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 opacity-55" />
                            <input
                                type="search"
                                value={searchQuery}
                                onChange={(e) => handleSearchChange(e.target.value)}
                                placeholder="Buscar por nome ou e-mail..."
                                className="nb-input py-1.5 pl-9 text-xs"
                            />
                        </div>
                    </div>

                    {paginatedUsers.length === 0 ? (
                        <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
                            <p className="text-sm font-extrabold">Nenhuma conta encontrada</p>
                            <p className="text-xs opacity-70">Ajuste a busca ou o filtro de perfil, ou cadastre um novo usuário</p>
                            {(roleFilter !== 'all' || searchQuery !== '') && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        handleFilterChange('all');
                                        handleSearchChange('');
                                    }}
                                    className="mt-1 cursor-pointer text-xs font-extrabold uppercase underline"
                                >
                                    Limpar filtros
                                </button>
                            )}
                        </div>
                    ) : (
                        <>
                            <div className="divide-y divide-black/15 dark:divide-white/15">
                                {paginatedUsers.map((user) => {
                                    const isCurrentUser = user.id === auth.user?.id;
                                    const showDeleteAction = user.role !== 'admin' && !isCurrentUser;

                                    return (
                                        <div
                                            key={user.id}
                                            className="flex flex-col gap-3 px-4 py-3 transition-colors hover:bg-[#faf7f0]/75 sm:flex-row sm:items-center sm:justify-between sm:px-5 dark:hover:bg-neutral-900/50"
                                        >
                                            <button
                                                type="button"
                                                onClick={() => openDetailModal(user.id)}
                                                className="group flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left"
                                            >
                                                <div
                                                    className={`flex size-9 shrink-0 items-center justify-center rounded-sm border-2 border-black font-mono text-xs font-black text-neutral-950 ${ROLE_AVATAR_BG[user.role]}`}
                                                >
                                                    {user.name.slice(0, 1).toUpperCase()}
                                                </div>

                                                <div className="min-w-0">
                                                    <div className="flex items-center gap-2">
                                                        <p className="truncate text-sm font-black group-hover:underline">{user.name}</p>
                                                        {isCurrentUser && (
                                                            <span className="shrink-0 font-mono text-[10px] font-bold uppercase opacity-60">
                                                                (você)
                                                            </span>
                                                        )}
                                                    </div>
                                                    <p className="truncate font-mono text-xs opacity-70">{user.email}</p>
                                                </div>
                                            </button>

                                            <div className="flex shrink-0 items-center justify-between gap-2.5 pl-12 sm:justify-end sm:pl-0">
                                                <RoleBadge role={user.role} label={user.role_label} />

                                                <select
                                                    aria-label={`Perfil de ${user.name}`}
                                                    className="nb-input w-36 py-1 text-xs font-bold disabled:opacity-50"
                                                    value={user.role}
                                                    disabled={isCurrentUser || updatingUserId === user.id || deletingUserId === user.id}
                                                    onChange={(e) => handleRoleChange(user.id, e.target.value as UserRole)}
                                                >
                                                    {roleOptions.map((option) => (
                                                        <option key={option.value} value={option.value}>
                                                            {option.label}
                                                        </option>
                                                    ))}
                                                </select>

                                                <button
                                                    type="button"
                                                    onClick={() => openDetailModal(user.id)}
                                                    aria-label={`Ver detalhes de ${user.name}`}
                                                    title="Ver detalhes"
                                                    className="nb-btn nb-btn-secondary px-2 py-1.5 text-xs"
                                                >
                                                    <Eye className="size-3.5" />
                                                </button>

                                                {showDeleteAction && (
                                                    <button
                                                        type="button"
                                                        disabled={!user.can_delete || deletingUserId === user.id}
                                                        onClick={() => setUserToDelete(user)}
                                                        aria-label={`Excluir ${user.name}`}
                                                        title={user.delete_blocked_reason ?? 'Excluir usuário'}
                                                        className="nb-btn nb-btn-danger px-2 py-1.5 text-xs disabled:opacity-40"
                                                    >
                                                        <Trash2 className="size-3.5" />
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>

                            {totalPages > 1 && (
                                <div className="flex flex-wrap items-center justify-between gap-3 border-t-2 border-black/15 bg-[#faf7f0] px-4 py-3 sm:px-5 dark:border-white/15 dark:bg-neutral-900">
                                    <p className="font-mono text-xs font-bold opacity-75">
                                        Mostrando {showingFrom}–{showingTo} de {filteredUsers.length}
                                    </p>

                                    <div className="flex items-center gap-2">
                                        <button
                                            type="button"
                                            disabled={safePage <= 1}
                                            onClick={() => setCurrentPage(safePage - 1)}
                                            className="nb-btn nb-btn-secondary px-2.5 py-1 text-xs"
                                        >
                                            <ChevronLeft className="size-3.5" />
                                            Anterior
                                        </button>

                                        <span className="px-1 font-mono text-xs font-black">
                                            {safePage} / {totalPages}
                                        </span>

                                        <button
                                            type="button"
                                            disabled={safePage >= totalPages}
                                            onClick={() => setCurrentPage(safePage + 1)}
                                            className="nb-btn nb-btn-secondary px-2.5 py-1 text-xs"
                                        >
                                            Próxima
                                            <ChevronRight className="size-3.5" />
                                        </button>
                                    </div>
                                </div>
                            )}
                        </>
                    )}
                </section>
            </div>

            {/* Modal de detalhes do usuário */}
            {selectedUser && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="user-detail-modal-title"
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
                    onClick={(event) => {
                        if (event.target === event.currentTarget) {
                            closeDetailModal();
                        }
                    }}
                >
                    <div className="nb-card max-h-[90vh] w-full max-w-lg overflow-y-auto p-0">
                        <div className="nb-topbar">
                            <span className="font-mono text-[11px] font-black tracking-widest uppercase opacity-75">
                                SCOREBENCH // CONTA #{selectedUser.id}
                            </span>
                            <button
                                type="button"
                                onClick={closeDetailModal}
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
                                    className={`flex size-12 shrink-0 items-center justify-center rounded-sm border-2 border-black font-mono text-base font-black text-neutral-950 ${ROLE_AVATAR_BG[selectedUser.role]}`}
                                >
                                    {selectedUser.name.slice(0, 1).toUpperCase()}
                                </div>

                                <div className="min-w-0 flex-1 space-y-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <h2 id="user-detail-modal-title" className="truncate text-lg font-black tracking-tight">
                                            {selectedUser.name}
                                        </h2>
                                        {selectedUser.id === auth.user?.id && (
                                            <span className="font-mono text-[10px] font-bold uppercase opacity-60">(você)</span>
                                        )}
                                    </div>

                                    <div className="flex flex-wrap items-center gap-2">
                                        <RoleBadge role={selectedUser.role} label={selectedUser.role_label} />

                                        {selectedUser.email_verified_at ? (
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
                                            onClick={() => handleCopyEmail(selectedUser.email)}
                                            className="inline-flex cursor-pointer items-center gap-1 rounded-sm border border-black bg-white px-1.5 py-0.5 text-[10px] font-extrabold text-neutral-950 hover:bg-neutral-100"
                                        >
                                            {copiedEmail ? (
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
                                    <p className="mt-1 truncate font-mono text-xs font-bold">{selectedUser.email}</p>
                                </div>

                                <div className="rounded-sm border-2 border-black/20 bg-[#faf7f0] p-3 dark:border-white/20 dark:bg-neutral-900">
                                    <p className="font-mono text-[10px] font-bold tracking-wider uppercase opacity-60">Cadastrado em</p>
                                    <p className="mt-1 font-mono text-xs font-bold">{formatDateTime(selectedUser.created_at)}</p>
                                </div>

                                <div className="rounded-sm border-2 border-black/20 bg-[#faf7f0] p-3 dark:border-white/20 dark:bg-neutral-900">
                                    <p className="font-mono text-[10px] font-bold tracking-wider uppercase opacity-60">Última atualização</p>
                                    <p className="mt-1 font-mono text-xs font-bold">{formatDateTime(selectedUser.updated_at)}</p>
                                </div>
                            </div>

                            {/* Atividade no sistema */}
                            <div className="space-y-2">
                                <p className="font-mono text-[10px] font-black tracking-widest uppercase opacity-65">Atividade na plataforma</p>

                                <div className={`grid gap-2.5 ${selectedUserMetrics.length === 1 ? 'grid-cols-1' : 'grid-cols-2'}`}>
                                    {selectedUserMetrics.map((metric) => (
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
                                    value={selectedUser.role}
                                    disabled={selectedUser.id === auth.user?.id || updatingUserId === selectedUser.id}
                                    onChange={(e) => handleRoleChange(selectedUser.id, e.target.value as UserRole)}
                                >
                                    {roleOptions.map((option) => (
                                        <option key={option.value} value={option.value}>
                                            {option.label}
                                        </option>
                                    ))}
                                </select>
                                {selectedUser.id === auth.user?.id && (
                                    <p className="text-[11px] opacity-65">Você não pode alterar o próprio perfil de acesso.</p>
                                )}
                            </div>

                            {selectedUser.role !== 'admin' && selectedUser.id !== auth.user?.id && selectedUser.delete_blocked_reason && (
                                <p className="rounded-sm border border-black/20 bg-[#faf7f0] px-3 py-2 text-[11px] font-semibold opacity-80 dark:border-white/20 dark:bg-neutral-900">
                                    Exclusão indisponível: {selectedUser.delete_blocked_reason.toLowerCase()}.
                                </p>
                            )}

                            <div className="flex items-center justify-between gap-2 border-t border-black/15 pt-3 dark:border-white/15">
                                {selectedUser.role !== 'admin' && selectedUser.id !== auth.user?.id ? (
                                    <button
                                        type="button"
                                        disabled={!selectedUser.can_delete || deletingUserId === selectedUser.id}
                                        title={selectedUser.delete_blocked_reason ?? 'Excluir usuário'}
                                        onClick={() => setUserToDelete(selectedUser)}
                                        className="nb-btn nb-btn-danger text-xs disabled:opacity-40"
                                    >
                                        <Trash2 className="size-3.5" />
                                        Excluir usuário
                                    </button>
                                ) : (
                                    <span />
                                )}

                                <button type="button" onClick={closeDetailModal} className="nb-btn nb-btn-secondary text-xs">
                                    Fechar
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal de confirmação de exclusão de usuário */}
            {userToDelete && (
                <ConfirmActionModal
                    open={Boolean(userToDelete)}
                    processing={deletingUserId === userToDelete.id}
                    kicker="SCOREBENCH // EXCLUIR USUÁRIO"
                    title={`Excluir ${userToDelete.name}?`}
                    description={`A conta ${userToDelete.email} (${userToDelete.role_label}) será removida permanentemente da plataforma`}
                    consequences={[
                        'Inscrições, vínculos de banca sem avaliações lançadas, convites e notificações desta conta serão removidos',
                        'Esta ação não pode ser desfeita',
                    ]}
                    confirmLabel="Excluir usuário"
                    confirmStyle="nb-btn-danger"
                    tone="rose"
                    onClose={() => setUserToDelete(null)}
                    onConfirm={handleConfirmDelete}
                />
            )}

            {/* Modal de cadastro de novo usuário */}
            {createModalOpen && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="create-user-modal-title"
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
                    onClick={(event) => {
                        if (event.target === event.currentTarget) {
                            closeCreateModal();
                        }
                    }}
                >
                    <div className="nb-card max-h-[90vh] w-full max-w-lg overflow-y-auto p-0">
                        <div className="nb-topbar">
                            <span className="font-mono text-[11px] font-black tracking-widest uppercase opacity-75">SCOREBENCH // NOVO USUÁRIO</span>
                            <button
                                type="button"
                                onClick={closeCreateModal}
                                disabled={processing}
                                aria-label="Fechar"
                                className="cursor-pointer rounded-xs p-0.5 opacity-70 hover:opacity-100 disabled:opacity-40"
                            >
                                <X className="size-4" />
                            </button>
                        </div>

                        <form onSubmit={handleCreateUser} className="flex flex-col gap-4 p-5">
                            <div>
                                <h2 id="create-user-modal-title" className="text-lg font-black tracking-tight">
                                    Cadastrar nova conta
                                </h2>
                                <p className="mt-0.5 text-xs opacity-75">
                                    A conta já nasce verificada e pronta para acessar com o perfil selecionado
                                </p>
                            </div>

                            <div className="flex flex-col gap-1.5">
                                <label htmlFor="name" className="text-xs font-extrabold uppercase">
                                    Nome <span className="text-rose-600">*</span>
                                </label>
                                <input
                                    id="name"
                                    type="text"
                                    className="nb-input"
                                    value={data.name}
                                    onChange={(e) => setData('name', e.target.value)}
                                    placeholder="Digite o nome completo do usuário"
                                    required
                                />
                                <InputError message={errors.name} />
                            </div>

                            <div className="flex flex-col gap-1.5">
                                <label htmlFor="email" className="text-xs font-extrabold uppercase">
                                    E-mail <span className="text-rose-600">*</span>
                                </label>
                                <input
                                    id="email"
                                    type="email"
                                    className="nb-input"
                                    value={data.email}
                                    onChange={(e) => setData('email', e.target.value)}
                                    placeholder="usuario@scorebench.com"
                                    required
                                />
                                <InputError message={errors.email} />
                            </div>

                            <div className="flex flex-col gap-1.5">
                                <label htmlFor="role" className="text-xs font-extrabold uppercase">
                                    Perfil de acesso <span className="text-rose-600">*</span>
                                </label>
                                <select
                                    id="role"
                                    className="nb-input"
                                    value={data.role}
                                    onChange={(e) => setData('role', e.target.value as UserRole)}
                                >
                                    {roleOptions.map((option) => (
                                        <option key={option.value} value={option.value}>
                                            {option.label}
                                        </option>
                                    ))}
                                </select>
                                <InputError message={errors.role} />
                            </div>

                            <div className="flex flex-col gap-1.5">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <label htmlFor="password" className="text-xs font-extrabold uppercase">
                                        Senha inicial <span className="text-rose-600">*</span>
                                    </label>

                                    <div className="flex items-center gap-1.5">
                                        <button
                                            type="button"
                                            onClick={handleGeneratePassword}
                                            disabled={processing}
                                            className="inline-flex cursor-pointer items-center gap-1 rounded-sm border-2 border-black bg-sky-200 px-2 py-0.5 text-[11px] font-extrabold text-neutral-950 shadow-[1px_1px_0_0_#000] transition-transform hover:-translate-x-0.5 hover:-translate-y-0.5 disabled:opacity-40"
                                        >
                                            <KeyRound className="size-3" />
                                            Gerar
                                        </button>
                                        <button
                                            type="button"
                                            onClick={handleCopyPassword}
                                            disabled={data.password === '' || processing}
                                            className="inline-flex cursor-pointer items-center gap-1 rounded-sm border-2 border-black bg-[#fbf8f2] px-2 py-0.5 text-[11px] font-extrabold text-neutral-950 shadow-[1px_1px_0_0_#000] transition-transform hover:-translate-x-0.5 hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-40"
                                        >
                                            {copiedPassword ? (
                                                <>
                                                    <Check className="size-3" />
                                                    Copiada
                                                </>
                                            ) : (
                                                <>
                                                    <Copy className="size-3" />
                                                    Copiar
                                                </>
                                            )}
                                        </button>
                                    </div>
                                </div>

                                <PasswordInput
                                    id="password"
                                    value={data.password}
                                    onChange={(e) => {
                                        setData('password', e.target.value);
                                        setCopiedPassword(false);
                                    }}
                                    disabled={processing}
                                    placeholder="Mínimo 8 caracteres"
                                    autoComplete="new-password"
                                    required
                                />
                                <PasswordRequirements password={data.password} />
                                <InputError message={errors.password} />
                            </div>

                            <div className="flex flex-col gap-1.5">
                                <label htmlFor="password_confirmation" className="text-xs font-extrabold uppercase">
                                    Confirmar senha <span className="text-rose-600">*</span>
                                </label>
                                <PasswordInput
                                    id="password_confirmation"
                                    value={data.password_confirmation}
                                    onChange={(e) => setData('password_confirmation', e.target.value)}
                                    disabled={processing}
                                    placeholder="Repita a senha"
                                    autoComplete="new-password"
                                    required
                                />

                                {hasConfirmation && (
                                    <div
                                        className={`flex items-center gap-1.5 rounded-sm border px-2 py-1 text-[11px] font-bold transition-colors ${
                                            passwordsMatch
                                                ? 'border-black bg-lime-200 text-neutral-950 dark:border-lime-400 dark:bg-lime-950/60 dark:text-lime-200'
                                                : 'border-rose-600 bg-rose-100 text-rose-800 dark:border-rose-500 dark:bg-rose-950/60 dark:text-rose-200'
                                        }`}
                                    >
                                        {passwordsMatch ? (
                                            <>
                                                <Check className="size-3.5 shrink-0 stroke-3" />
                                                <span>As senhas coincidem</span>
                                            </>
                                        ) : (
                                            <>
                                                <X className="size-3.5 shrink-0 stroke-3" />
                                                <span>As senhas não coincidem</span>
                                            </>
                                        )}
                                    </div>
                                )}

                                <InputError message={errors.password_confirmation} />
                            </div>

                            <div className="flex items-center justify-end gap-2 border-t border-black/15 pt-3 dark:border-white/15">
                                <button type="button" onClick={closeCreateModal} disabled={processing} className="nb-btn nb-btn-secondary text-xs">
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    disabled={processing || (hasConfirmation && !passwordsMatch)}
                                    className="nb-btn nb-btn-primary text-xs disabled:opacity-50"
                                >
                                    {processing ? <LoaderCircle className="size-3.5 animate-spin" /> : <UserPlus className="size-3.5" />}
                                    Cadastrar usuário
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </AppLayout>
    );
}
