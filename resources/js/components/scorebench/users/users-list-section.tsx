import { PaginationBar } from '@/components/scorebench/pagination-bar';
import { UserAvatar } from '@/components/scorebench/profiles/user-avatar';
import { RoleBadge } from '@/components/scorebench/status-badge';
import { type PaginatedResponse, type UserRole } from '@/types/scorebench';
import { Link, router } from '@inertiajs/react';
import { Eye, Search, Trash2, UserRound, Users } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { type ManagedUserItem, type RoleOption } from './types';

interface UsersListSectionProps {
    users: PaginatedResponse<ManagedUserItem>;
    roleOptions: RoleOption[];
    roleCounts: Record<'all' | UserRole, number>;
    filters: {
        search: string;
        role: 'all' | UserRole;
    };
    currentUserId: number | undefined;
    updatingUserId: number | null;
    deletingUserId: number | null;
    onOpenDetail: (userId: number) => void;
    onRoleChange: (userId: number, newRole: UserRole) => void;
    onRequestDelete: (user: ManagedUserItem) => void;
}

export function UsersListSection({
    users,
    roleOptions,
    roleCounts,
    filters,
    currentUserId,
    updatingUserId,
    deletingUserId,
    onOpenDetail,
    onRoleChange,
    onRequestDelete,
}: UsersListSectionProps) {
    const [searchInput, setSearchInput] = useState(filters.search);
    const [prevFilterSearch, setPrevFilterSearch] = useState(filters.search);
    const debounceRef = useRef<number | null>(null);

    if (filters.search !== prevFilterSearch) {
        setPrevFilterSearch(filters.search);
        setSearchInput(filters.search);
    }

    useEffect(() => {
        return () => {
            if (debounceRef.current !== null) {
                window.clearTimeout(debounceRef.current);
            }
        };
    }, []);

    function visitWithFilters(overrides: { search?: string; role?: 'all' | UserRole; page?: number }): void {
        const nextSearch = (overrides.search ?? searchInput).trim();
        const nextRole = overrides.role ?? filters.role;
        const nextPage = overrides.page ?? 1;

        const params: Record<string, string | number> = {};
        if (nextSearch !== '') {
            params.search = nextSearch;
        }
        if (nextRole !== 'all') {
            params.role = nextRole;
        }
        if (nextPage > 1) {
            params.page = nextPage;
        }

        router.get('/users', params, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });
    }

    function cancelDebounce(): void {
        if (debounceRef.current !== null) {
            window.clearTimeout(debounceRef.current);
            debounceRef.current = null;
        }
    }

    function handleFilterChange(nextRole: 'all' | UserRole): void {
        cancelDebounce();
        visitWithFilters({ role: nextRole, page: 1 });
    }

    function handleSearchChange(nextSearch: string): void {
        setSearchInput(nextSearch);
        cancelDebounce();
        debounceRef.current = window.setTimeout(() => {
            visitWithFilters({ search: nextSearch, page: 1 });
        }, 300);
    }

    function handleClearFilters(): void {
        cancelDebounce();
        setSearchInput('');
        visitWithFilters({ search: '', role: 'all', page: 1 });
    }

    const hasActiveFilters = filters.role !== 'all' || filters.search !== '';

    return (
        <section id="contas-cadastradas" className="nb-card scroll-mt-6 overflow-hidden p-0">
            <div className="nb-topbar">
                <div className="flex items-center gap-2">
                    <Users className="size-4" />
                    <h2 className="text-xs font-black tracking-wider uppercase">Contas cadastradas</h2>
                </div>
                <span className="font-mono text-[11px] font-bold opacity-65">
                    {users.meta.total} de {roleCounts.all} encontrada(s)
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
                            className={`nb-tab px-2.5 py-1 ${filters.role === tab.value ? 'nb-tab-active' : ''}`}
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
                        value={searchInput}
                        onChange={(e) => handleSearchChange(e.target.value)}
                        placeholder="Buscar por nome ou e-mail..."
                        className="nb-input py-1.5 pl-9 text-xs"
                    />
                </div>
            </div>

            {users.data.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
                    <p className="text-sm font-extrabold">Nenhuma conta encontrada</p>
                    <p className="text-xs opacity-70">Ajuste a busca ou o filtro de perfil, ou cadastre um novo usuário</p>
                    {hasActiveFilters && (
                        <button type="button" onClick={handleClearFilters} className="mt-1 cursor-pointer text-xs font-extrabold uppercase underline">
                            Limpar filtros
                        </button>
                    )}
                </div>
            ) : (
                <>
                    <div className="divide-y divide-black/15 dark:divide-white/15">
                        {users.data.map((user) => {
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
                                        <UserAvatar name={user.name} role={user.role} avatarUrl={user.avatar_url} size="sm" />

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

                    <PaginationBar meta={users.meta} embedded onPageChange={(page) => visitWithFilters({ page })} />
                </>
            )}
        </section>
    );
}
