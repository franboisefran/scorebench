import HeadingSmall from '@/components/heading-small';
import AppLayout from '@/layouts/app-layout';
import SettingsLayout from '@/layouts/settings/layout';
import { type BreadcrumbItem } from '@/types';
import { type NotificationCategoryOption } from '@/types/scorebench';
import { Head, Link, useForm } from '@inertiajs/react';
import { Bell, Mail } from 'lucide-react';
import { SubmitEvent } from 'react';

interface NotificationPreferencesPageProps {
    categories: NotificationCategoryOption[];
    preferences: Record<string, boolean>;
}

const breadcrumbs: BreadcrumbItem[] = [
    {
        title: 'Preferências de notificações',
        href: '/settings/notifications',
    },
];

export default function NotificationPreferencesSettings({ categories, preferences }: NotificationPreferencesPageProps) {
    const { data, setData, patch, processing, recentlySuccessful } = useForm<Record<string, boolean>>(preferences);

    function handleSubmit(event: SubmitEvent<HTMLFormElement>): void {
        event.preventDefault();
        patch('/settings/notifications', {
            preserveScroll: true,
        });
    }

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Preferências de notificações" />

            <SettingsLayout>
                <form onSubmit={handleSubmit} className="nb-card space-y-6 p-6">
                    <HeadingSmall
                        title="Notificações por e-mail"
                        description="Escolha quais categorias também devem disparar e-mails além do alerta no sino da plataforma"
                    />

                    <div className="rounded-md border-2 border-black bg-[#faf7f0] p-3 text-xs leading-relaxed dark:border-neutral-700 dark:bg-neutral-900">
                        <p className="flex items-center gap-1.5 font-extrabold">
                            <Bell className="size-3.5" />
                            Avisos in-app sempre ativos
                        </p>
                        <p className="mt-1 opacity-80">
                            Os alertas na{' '}
                            <Link href="/notifications" className="font-bold underline">
                                central de notificações
                            </Link>{' '}
                            e convites de banca continuam sempre disponíveis, mesmo quando o e-mail de uma categoria é desativado
                        </p>
                    </div>

                    <div className="space-y-3">
                        {categories.map((category) => {
                            const checked = Boolean(data[category.key]);

                            return (
                                <label
                                    key={category.key}
                                    className="flex cursor-pointer items-start justify-between gap-4 rounded-md border-2 border-black bg-white p-4 transition-colors hover:bg-amber-50/70 dark:border-neutral-700 dark:bg-neutral-950 dark:hover:bg-neutral-900"
                                >
                                    <div className="space-y-1">
                                        <span className="flex items-center gap-1.5 text-sm font-black">
                                            <Mail className="size-3.5 opacity-75" />
                                            {category.label}
                                        </span>
                                        {category.description && <p className="text-xs leading-relaxed opacity-75">{category.description}</p>}
                                    </div>

                                    <input
                                        type="checkbox"
                                        checked={checked}
                                        onChange={(event) => setData(category.key, event.target.checked)}
                                        className="mt-1 size-4 shrink-0 cursor-pointer accent-black"
                                    />
                                </label>
                            );
                        })}
                    </div>

                    <div className="flex items-center gap-3">
                        <button type="submit" disabled={processing} className="nb-btn nb-btn-primary text-sm">
                            {processing ? 'Salvando...' : 'Salvar preferências'}
                        </button>
                        {recentlySuccessful && <span className="text-xs font-extrabold text-emerald-700 dark:text-emerald-400">Salvo!</span>}
                    </div>
                </form>
            </SettingsLayout>
        </AppLayout>
    );
}
