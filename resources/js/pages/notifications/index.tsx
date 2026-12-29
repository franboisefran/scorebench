import { getNotificationVisual } from '@/components/scorebench/notification-icon';
import { PaginationBar } from '@/components/scorebench/pagination-bar';
import AppLayout from '@/layouts/app-layout';
import { formatDateTime } from '@/lib/scorebench';
import { type BreadcrumbItem } from '@/types';
import { type NotificationCategoryOption, type PaginatedResponse, type UserNotificationItem } from '@/types/scorebench';
import { Head, Link, router } from '@inertiajs/react';
import { Bell, CheckCheck, ExternalLink, Search, SlidersHorizontal, Trash2, X } from 'lucide-react';
import { SubmitEvent, useState } from 'react';

interface NotificationsIndexProps {
    notificationsList: PaginatedResponse<UserNotificationItem>;
    counts: {
        all: number;
        unread: number;
        read: number;
    };
    filters: {
        q: string;
        status: 'all' | 'unread' | 'read';
        category: string;
    };
    categories: NotificationCategoryOption[];
}

const breadcrumbs: BreadcrumbItem[] = [
    {
        title: 'Notificações',
        href: '/notifications',
    },
];

export default function NotificationsIndex({ notificationsList, counts, filters, categories }: NotificationsIndexProps) {
    const [searchInput, setSearchInput] = useState(filters.q);
    const [busyAction, setBusyAction] = useState(false);

    function applyFilters(next: Partial<{ q: string; status: string; category: string; page: number }>): void {
        const params: Record<string, string | number> = {};
        const q = next.q !== undefined ? next.q.trim() : filters.q;
        const status = next.status !== undefined ? next.status : filters.status;
        const category = next.category !== undefined ? next.category : filters.category;

        if (q !== '') {
            params.q = q;
        }
        if (status !== 'all') {
            params.status = status;
        }
        if (category !== 'all') {
            params.category = category;
        }
        if (next.page !== undefined && next.page > 1) {
            params.page = next.page;
        }

        router.get('/notifications', params, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });
    }

    function handleSearchSubmit(event: SubmitEvent<HTMLFormElement>): void {
        event.preventDefault();
        applyFilters({ q: searchInput, page: 1 });
    }

    function handleClearFilters(): void {
        setSearchInput('');
        router.get('/notifications', {}, { preserveState: true, preserveScroll: true, replace: true });
    }

    function handleOpenNotification(item: UserNotificationItem): void {
        const targetPath = item.url ? new URL(item.url, window.location.origin).pathname + new URL(item.url, window.location.origin).hash : null;

        if (!item.read_at) {
            router.post(`/notifications/${item.id}/read`, { redirect: targetPath }, { preserveScroll: true });
            return;
        }

        if (targetPath) {
            router.visit(targetPath);
        }
    }

    function handleMarkAsRead(item: UserNotificationItem): void {
        router.post(`/notifications/${item.id}/read`, {}, { preserveScroll: true });
    }

    function handleDelete(item: UserNotificationItem): void {
        router.delete(`/notifications/${item.id}`, { preserveScroll: true });
    }

    function handleMarkAllRead(): void {
        router.post(
            '/notifications/read-all',
            {},
            {
                preserveScroll: true,
                onStart: () => setBusyAction(true),
                onFinish: () => setBusyAction(false),
            },
        );
    }

    function handleClearRead(): void {
        router.delete('/notifications/read', {
            preserveScroll: true,
            onStart: () => setBusyAction(true),
            onFinish: () => setBusyAction(false),
        });
    }

    const hasActiveFilters = filters.q !== '' || filters.status !== 'all' || filters.category !== 'all';

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Central de notificações" />

            <div className="mx-auto w-full max-w-5xl space-y-6 p-4 md:p-6">
                <section className="nb-card overflow-hidden p-0">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-black bg-[#fbf8f2] px-5 py-3 dark:border-neutral-700 dark:bg-neutral-900">
                        <span className="font-mono text-xs font-black tracking-widest uppercase">SCOREBENCH // CENTRAL DE NOTIFICAÇÕES</span>
                        <div className="flex flex-wrap items-center gap-2">
                            <Link href="/settings/notifications" className="nb-btn nb-btn-secondary px-3 py-1.5 text-xs">
                                <SlidersHorizontal className="size-3.5" />
                                Preferências de e-mail
                            </Link>
                            {counts.unread > 0 && (
                                <button
                                    type="button"
                                    disabled={busyAction}
                                    onClick={handleMarkAllRead}
                                    className="nb-btn nb-btn-primary px-3 py-1.5 text-xs"
                                >
                                    <CheckCheck className="size-3.5" />
                                    Marcar todas como lidas
                                </button>
                            )}
                            {counts.read > 0 && (
                                <button
                                    type="button"
                                    disabled={busyAction}
                                    onClick={handleClearRead}
                                    className="nb-btn nb-btn-secondary px-3 py-1.5 text-xs"
                                >
                                    <Trash2 className="size-3.5" />
                                    Limpar lidas ({counts.read})
                                </button>
                            )}
                        </div>
                    </div>

                    <div className="space-y-4 p-5">
                        <div className="flex flex-wrap items-center gap-2">
                            {(
                                [
                                    { key: 'all', label: 'Todas', count: counts.all },
                                    { key: 'unread', label: 'Não lidas', count: counts.unread },
                                    { key: 'read', label: 'Lidas', count: counts.read },
                                ] as const
                            ).map((tab) => (
                                <button
                                    key={tab.key}
                                    type="button"
                                    onClick={() => applyFilters({ status: tab.key, page: 1 })}
                                    className={`nb-tab px-3 py-1.5 text-xs ${filters.status === tab.key ? 'nb-tab-active' : ''}`}
                                >
                                    {tab.label}
                                    <span className="ml-1.5 font-mono text-[11px] opacity-80">({tab.count})</span>
                                </button>
                            ))}
                        </div>

                        <form onSubmit={handleSearchSubmit} className="grid gap-3 md:grid-cols-[1fr_240px_auto]">
                            <div className="relative">
                                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 opacity-55" />
                                <input
                                    type="search"
                                    value={searchInput}
                                    onChange={(event) => setSearchInput(event.target.value)}
                                    placeholder="Buscar por título ou mensagem..."
                                    className="nb-input w-full pl-9 text-sm"
                                />
                            </div>

                            <select
                                aria-label="Filtrar por categoria"
                                value={filters.category}
                                onChange={(event) => applyFilters({ category: event.target.value, page: 1 })}
                                className="nb-input text-sm"
                            >
                                <option value="all">Todas as categorias</option>
                                {categories.map((category) => (
                                    <option key={category.key} value={category.key}>
                                        {category.label}
                                    </option>
                                ))}
                            </select>

                            <div className="flex items-center gap-2">
                                <button type="submit" className="nb-btn nb-btn-primary px-4 py-2 text-xs">
                                    Filtrar
                                </button>
                                {hasActiveFilters && (
                                    <button type="button" onClick={handleClearFilters} className="nb-btn nb-btn-secondary px-3 py-2 text-xs">
                                        <X className="size-3.5" />
                                        Limpar
                                    </button>
                                )}
                            </div>
                        </form>
                    </div>

                    {notificationsList.data.length === 0 ? (
                        <div className="border-t-2 border-black/15 px-5 py-12 text-center dark:border-white/15">
                            <Bell className="mx-auto mb-2 size-7 opacity-40" />
                            <p className="text-sm font-black">Nenhuma notificação encontrada</p>
                            <p className="mt-1 text-xs opacity-70">
                                {hasActiveFilters
                                    ? 'Tente ajustar a busca ou limpar os filtros ativos'
                                    : 'Quando houver novidades nos seus desafios ou avaliações, elas aparecerão aqui'}
                            </p>
                        </div>
                    ) : (
                        <ul className="divide-y-2 divide-black/15 border-t-2 border-black/15 dark:divide-white/15 dark:border-white/15">
                            {notificationsList.data.map((item) => {
                                const isUnread = !item.read_at;
                                const visual = getNotificationVisual(item.type);

                                return (
                                    <li
                                        key={item.id}
                                        className={`flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-start sm:justify-between ${
                                            isUnread ? 'bg-amber-50/90 dark:bg-amber-950/25' : ''
                                        }`}
                                    >
                                        <div className="flex min-w-0 flex-1 items-start gap-3">
                                            <span
                                                className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-xs border-2 border-black ${
                                                    isUnread ? visual.unreadBg : 'bg-white text-neutral-700'
                                                }`}
                                            >
                                                {visual.icon}
                                            </span>
                                            <div className="min-w-0 flex-1 space-y-1">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <p className="text-sm font-black">{item.title}</p>
                                                    {isUnread && (
                                                        <span className="rounded-xs border border-black bg-amber-300 px-1.5 py-0.5 font-mono text-[10px] font-black text-neutral-950 uppercase">
                                                            Nova
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="text-xs leading-relaxed opacity-85">{item.message}</p>
                                                {item.created_at && (
                                                    <p className="font-mono text-[11px] font-bold opacity-60">{formatDateTime(item.created_at)}</p>
                                                )}
                                            </div>
                                        </div>

                                        <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">
                                            {item.url && (
                                                <button
                                                    type="button"
                                                    onClick={() => handleOpenNotification(item)}
                                                    className="nb-btn nb-btn-primary px-2.5 py-1 text-xs"
                                                >
                                                    <ExternalLink className="size-3.5" />
                                                    Abrir
                                                </button>
                                            )}
                                            {isUnread && (
                                                <button
                                                    type="button"
                                                    onClick={() => handleMarkAsRead(item)}
                                                    className="nb-btn nb-btn-secondary px-2.5 py-1 text-xs"
                                                >
                                                    <CheckCheck className="size-3.5" />
                                                    Lida
                                                </button>
                                            )}
                                            <button
                                                type="button"
                                                aria-label="Excluir notificação"
                                                onClick={() => handleDelete(item)}
                                                className="nb-btn nb-btn-secondary px-2 py-1 text-xs"
                                            >
                                                <Trash2 className="size-3.5" />
                                            </button>
                                        </div>
                                    </li>
                                );
                            })}
                        </ul>
                    )}

                    <PaginationBar meta={notificationsList.meta} onPageChange={(page) => applyFilters({ page })} embedded />
                </section>
            </div>
        </AppLayout>
    );
}
