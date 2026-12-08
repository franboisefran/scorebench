import Heading from '@/components/heading';
import { cn } from '@/lib/utils';
import { type NavItem } from '@/types';
import { Link } from '@inertiajs/react';

const sidebarNavItems: NavItem[] = [
    {
        title: 'Perfil',
        url: '/settings/profile',
        icon: null,
    },
    {
        title: 'Senha',
        url: '/settings/password',
        icon: null,
    },
    {
        title: 'Aparência',
        url: '/settings/appearance',
        icon: null,
    },
];

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
    const currentPath = window.location.pathname;

    return (
        <div className="px-4 py-6">
            <Heading title="Configurações" description="Gerencie as informações do seu perfil e da sua conta" />

            <div className="flex flex-col gap-8 lg:flex-row lg:gap-10">
                <aside className="w-full max-w-xl lg:w-52">
                    <nav className="flex flex-col gap-2">
                        {sidebarNavItems.map((item) => (
                            <Link
                                key={item.url}
                                href={item.url}
                                prefetch
                                className={cn(
                                    'nb-btn w-full justify-start text-sm',
                                    currentPath === item.url && 'nb-btn-primary',
                                )}
                            >
                                {item.title}
                            </Link>
                        ))}
                    </nav>
                </aside>

                <div className="flex-1 md:max-w-2xl">
                    <section className="max-w-xl space-y-8">{children}</section>
                </div>
            </div>
        </div>
    );
}