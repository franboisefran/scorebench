import { RoleBadge } from '@/components/scorebench/status-badge';
import { type UserRole } from '@/types/scorebench';
import { Link } from '@inertiajs/react';
import { ChevronLeft, ChevronRight, Eye, Search, Trash2, UserRound, Users } from 'lucide-react';
import { useState } from 'react';
import { ROLE_AVATAR_BG, type ManagedUserItem, type RoleOption } from './types';

interface UsersListSectionProps {
    users: ManagedUserItem[];
    roleOptions: RoleOption[];
    roleCounts: Record<'all' | UserRole, number>;
    currentUserId: number | undefined;
    updatingUserId: number | null;
    deletingUserId: number | null;
    onOpenDetail: (userId: number) => void;
    onRoleChange: (userId: number, newRole: UserRole) => void;
    onRequestDelete: (user: ManagedUserItem) => void;
}

const USERS_PER_PAGE = 8;

export function UsersListSection({
    users,
    roleOptions,
    roleCounts,
    currentUserId,
    updatingUserId,
    deletingUserId,
    onOpenDetail,
    onRoleChange,
    onRequestDelete,
}: UsersListSectionProps) {
    const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
    const [searchQuery, setSearchQuery] = useState('');
    const [currentPage, setCurrentPage] = useState(1);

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

    return (
        <section className="nb-card overflow-hidden p-0">
            <div className="nb-topbar">
                <div className="flex items-center gap-2">
                    <Users className="size-4" />
                    <h2 className="text-xs font-black tracking-wider uppercase">Contas cadastradas</h2>
                </div>
                <span className="font-mono text-[11px] font-bold opacity-65">
                    {filteredUsers.length} de {roleCounts.all} encontrada(s)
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
                            <span className="font-mono text-[10px] opacity-70">{roleCounts[tab.value]}</span>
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
                            const isCurrentUser = user.id === currentUserId;
                            const showDeleteAction = user.role !== 'admin' && !isCurrentUser;
                            const profileHref = isCurrentUser ? '/profile' : `/profiles/${user.id}`;

                            return (
                                <div
                                    key={user.id}
                                    className="flex flex-col gap-3 px-4 py-3 transition-colors hover:bg-[#faf7f0]/75 sm:flex-row sm:items-center sm:justify-between sm:px-5 dark:hover:bg-neutral-900/50"
                                >
                                    <button
                                        type="button"
                                        onClick={() => onOpenDetail(user.id)}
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
                                                    <span className="shrink-0 font-mono text-[10px] font-bold uppercase opacity-60">(você)</span>
                                                )}
                                            </div>
                                            <p className="truncate font-mono text-xs opacity-70">{user.email}</p>
                                        </div>
                                    </button>

                                    <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 pl-12 sm:flex-nowrap sm:justify-end sm:gap-2.5 sm:pl-0">
                                        <RoleBadge role={user.role} label={user.role_label} />

                                        <select
                                            aria-label={`Perfil de ${user.name}`}
                                            className="nb-input w-36 py-1 text-xs font-bold disabled:opacity-50"
                                            value={user.role}
                                            disabled={isCurrentUser || updatingUserId === user.id || deletingUserId === user.id}
                                            onChange={(e) => onRoleChange(user.id, e.target.value as UserRole)}
                                        >
                                            {roleOptions.map((option) => (
                                                <option key={option.value} value={option.value}>
                                                    {option.label}
                                                </option>
                                            ))}
                                        </select>

                                        <Link
                                            href={profileHref}
                                            prefetch
                                            aria-label={`Ver perfil de ${user.name}`}
                                            title="Ver perfil"
                                            className="nb-btn nb-btn-secondary px-2 py-1.5 text-xs"
                                        >
                                            <UserRound className="size-3.5" />
                                        </Link>

                                        <button
                                            type="button"
                                            onClick={() => onOpenDetail(user.id)}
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
                                                onClick={() => onRequestDelete(user)}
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
    );
}