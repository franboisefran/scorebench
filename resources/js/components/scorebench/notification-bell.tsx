import { formatDateTime } from '@/lib/scorebench';
import { type SharedData } from '@/types';
import { type UserNotificationItem, type UserNotificationsPayload } from '@/types/scorebench';
import { router, usePage } from '@inertiajs/react';
import { Bell, CheckCheck, CheckCircle2, ClipboardCheck, Megaphone, Trophy, XCircle } from 'lucide-react';
import { type ReactNode, useEffect, useRef, useState } from 'react';

function renderNotificationIcon(type: string): { icon: ReactNode; unreadBg: string } {
    switch (type) {
        case 'homologation_approved':
        case 'appeal_granted':
            return { icon: <CheckCircle2 className="size-3.5" />, unreadBg: 'bg-emerald-300 text-neutral-950' };
        case 'homologation_rejected':
        case 'appeal_denied':
            return { icon: <XCircle className="size-3.5" />, unreadBg: 'bg-rose-300 text-neutral-950' };
        case 'evaluation_allocated':
            return { icon: <ClipboardCheck className="size-3.5" />, unreadBg: 'bg-sky-300 text-neutral-950' };
        case 'challenge_closed':
            return { icon: <Trophy className="size-3.5" />, unreadBg: 'bg-yellow-300 text-neutral-950' };
        case 'challenge_amendment':
            return { icon: <Megaphone className="size-3.5" />, unreadBg: 'bg-amber-300 text-neutral-950' };
        default:
            return { icon: <Bell className="size-3.5" />, unreadBg: 'bg-amber-300 text-neutral-950' };
    }
}

export function NotificationBell() {
    const { notifications } = usePage<SharedData & { notifications?: UserNotificationsPayload | null }>().props;
    const [open, setOpen] = useState(false);
    const [markingAll, setMarkingAll] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!open) {
            return;
        }

        function handleClickOutside(event: MouseEvent): void {
            if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
                setOpen(false);
            }
        }

        function handleKeyDown(event: KeyboardEvent): void {
            if (event.key === 'Escape') {
                setOpen(false);
            }
        }

        document.addEventListener('mousedown', handleClickOutside);
        window.addEventListener('keydown', handleKeyDown);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [open]);

    if (!notifications) {
        return null;
    }

    const { unread_count: unreadCount, items } = notifications;

    function handleNotificationClick(item: UserNotificationItem): void {
        setOpen(false);

        const targetPath = item.url ? new URL(item.url, window.location.origin).pathname + new URL(item.url, window.location.origin).hash : null;

        if (!item.read_at) {
            router.post(`/notifications/${item.id}/read`, { redirect: targetPath }, { preserveScroll: true });
            return;
        }

        if (targetPath) {
            router.visit(targetPath);
        }
    }

    function handleMarkAllRead(): void {
        router.post(
            '/notifications/read-all',
            {},
            {
                preserveScroll: true,
                onStart: () => setMarkingAll(true),
                onFinish: () => setMarkingAll(false),
            },
        );
    }

    return (
        <div ref={containerRef} className="relative ml-auto">
            <button
                type="button"
                aria-label="Notificações"
                aria-expanded={open}
                onClick={() => setOpen((prev) => !prev)}
                className="relative inline-flex size-9 cursor-pointer items-center justify-center rounded-md border-2 border-black bg-white text-neutral-950 shadow-[2px_2px_0_0_#000] transition-colors hover:bg-amber-200 dark:border-neutral-600 dark:bg-neutral-900 dark:text-neutral-100 dark:hover:bg-neutral-800"
            >
                <Bell className="size-4" />
                {unreadCount > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 flex min-w-5 items-center justify-center rounded-xs border-2 border-black bg-amber-300 px-1 font-mono text-[10px] leading-tight font-black text-neutral-950">
                        {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                )}
            </button>

            {open && (
                <div className="nb-card absolute right-0 z-50 mt-2 w-80 overflow-hidden p-0 sm:w-96">
                    <div className="flex items-center justify-between gap-2 border-b-2 border-black bg-[#fbf8f2] px-4 py-2.5 dark:border-neutral-700 dark:bg-neutral-900">
                        <span className="font-mono text-[11px] font-black tracking-widest uppercase">
                            Notificações {unreadCount > 0 ? `(${unreadCount})` : ''}
                        </span>
                        {unreadCount > 0 && (
                            <button
                                type="button"
                                disabled={markingAll}
                                onClick={handleMarkAllRead}
                                className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-extrabold underline opacity-80 hover:opacity-100"
                            >
                                <CheckCheck className="size-3.5" />
                                Marcar todas
                            </button>
                        )}
                    </div>

                    {items.length === 0 ? (
                        <p className="p-4 text-center text-xs font-semibold opacity-65">Nenhuma notificação por enquanto</p>
                    ) : (
                        <ul className="max-h-96 divide-y divide-black/15 overflow-y-auto dark:divide-white/15">
                            {items.map((item) => {
                                const isUnread = !item.read_at;
                                const visual = renderNotificationIcon(item.type);

                                return (
                                    <li key={item.id}>
                                        <button
                                            type="button"
                                            onClick={() => handleNotificationClick(item)}
                                            className={`flex w-full cursor-pointer items-start gap-2.5 px-4 py-3 text-left transition-colors hover:bg-amber-100/70 dark:hover:bg-neutral-800 ${
                                                isUnread ? 'bg-amber-50 dark:bg-amber-950/30' : ''
                                            }`}
                                        >
                                            <span
                                                className={`mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-xs border border-black ${
                                                    isUnread ? visual.unreadBg : 'bg-white text-neutral-700'
                                                }`}
                                            >
                                                {visual.icon}
                                            </span>
                                            <div className="min-w-0 flex-1 space-y-0.5">
                                                <p className="truncate text-xs font-black">{item.title}</p>
                                                <p className="line-clamp-2 text-xs leading-snug opacity-80">{item.message}</p>
                                                {item.created_at && (
                                                    <p className="font-mono text-[10px] font-bold opacity-60">{formatDateTime(item.created_at)}</p>
                                                )}
                                            </div>
                                            {isUnread && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-amber-500" />}
                                        </button>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </div>
            )}
        </div>
    );
}
