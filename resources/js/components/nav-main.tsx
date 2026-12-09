import { SidebarGroup, SidebarGroupLabel, SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '@/components/ui/sidebar';
import { cn } from '@/lib/utils';
import { type NavItem } from '@/types';
import { Link, usePage } from '@inertiajs/react';

export function NavMain({ items = [] }: { items: NavItem[] }) {
    const page = usePage();

    return (
        <SidebarGroup className="px-3.5 py-0 group-data-[collapsible=icon]:px-2">
            <SidebarGroupLabel className="px-1 text-[11px] font-black tracking-widest uppercase opacity-60">
                Plataforma
            </SidebarGroupLabel>
            <SidebarMenu className="mt-1.5 gap-2">
                {items.map((item) => {
                    const isActive = page.url === item.url || page.url.startsWith(`${item.url}/`);

                    return (
                        <SidebarMenuItem key={item.title}>
                            <SidebarMenuButton
                                asChild
                                isActive={isActive}
                                tooltip={item.title}
                                className={cn(
                                    'rounded-md border-2 px-3 font-bold transition-all group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0!',
                                    isActive
                                        ? 'border-black bg-amber-300 text-neutral-950 shadow-[2px_2px_0_0_#000] hover:bg-amber-300 hover:text-neutral-950 data-[active=true]:bg-amber-300 data-[active=true]:text-neutral-950 dark:border-black'
                                        : 'border-transparent hover:border-black hover:bg-white dark:hover:border-neutral-600 dark:hover:bg-neutral-900',
                                )}
                            >
                                <Link href={item.url} prefetch>
                                    {item.icon && <item.icon className="size-4 shrink-0" />}
                                    <span className="group-data-[collapsible=icon]:hidden">{item.title}</span>
                                </Link>
                            </SidebarMenuButton>
                        </SidebarMenuItem>
                    );
                })}
            </SidebarMenu>
        </SidebarGroup>
    );
}