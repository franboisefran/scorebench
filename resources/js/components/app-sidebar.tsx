import { NavMain } from '@/components/nav-main';
import { NavUser } from '@/components/nav-user';
import { RoleBadge } from '@/components/scorebench/status-badge';
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '@/components/ui/sidebar';
import { type NavItem, type SharedData } from '@/types';
import { Link, usePage } from '@inertiajs/react';
import { Activity, ClipboardCheck, LayoutGrid, ShieldCheck, Trophy, UserRound, Users } from 'lucide-react';
import AppLogo from './app-logo';

export function AppSidebar() {
    const { auth } = usePage<SharedData>().props;
    const role = auth.user?.role;
    const roleLabel = auth.user?.role_label;

    const mainNavItems: NavItem[] = [
        {
            title: 'Dashboard',
            url: '/dashboard',
            icon: LayoutGrid,
        },
        {
            title: 'Desafios',
            url: '/challenges',
            icon: Trophy,
        },
    ];

    if (role === 'admin' || role === 'evaluator') {
        mainNavItems.push({
            title: 'Avaliações',
            url: '/evaluations',
            icon: ClipboardCheck,
        });

        if (role === 'admin') {
            mainNavItems.push(
                {
                    title: 'Usuários',
                    url: '/users',
                    icon: Users,
                },
                {
                    title: 'Filas',
                    url: '/queues',
                    icon: Activity,
                },
            );
        }
    }

    return (
        <Sidebar collapsible="icon" variant="sidebar" className="border-r-2 border-black bg-[#fbf8f2] dark:border-neutral-700 dark:bg-neutral-950">
            <SidebarHeader className="border-b-2 border-black/15 pb-3 dark:border-neutral-800">
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton size="lg" asChild className="hover:bg-transparent">
                            <Link href="/dashboard" prefetch>
                                <AppLogo />
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>

                {role && roleLabel && (
                    <div className="px-2 pt-1 group-data-[collapsible=icon]:hidden">
                        <RoleBadge role={role} label={roleLabel} />
                    </div>
                )}
            </SidebarHeader>

            <SidebarContent className="pt-3">
                <NavMain items={mainNavItems} />
            </SidebarContent>

            <SidebarFooter className="gap-2 border-t-2 border-black/15 px-3.5 py-3 group-data-[collapsible=icon]:px-2 dark:border-neutral-800">
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton asChild size="sm" tooltip="Meu perfil" className="text-xs font-semibold opacity-75 hover:opacity-100">
                            <Link href="/profile" prefetch>
                                <UserRound className="size-4" />
                                <span>Meu perfil</span>
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                    <SidebarMenuItem>
                        <SidebarMenuButton
                            asChild
                            size="sm"
                            tooltip="Validar certificado"
                            className="text-xs font-semibold opacity-75 hover:opacity-100"
                        >
                            <Link href="/certificates/verify">
                                <ShieldCheck className="size-4" />
                                <span>Validar certificado</span>
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>

                <NavUser />
            </SidebarFooter>
        </Sidebar>
    );
}
