import { Breadcrumbs } from '@/components/breadcrumbs';
import { NotificationBell } from '@/components/scorebench/notification-bell';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { type BreadcrumbItem as BreadcrumbItemType } from '@/types';

export function AppSidebarHeader({ breadcrumbs = [] }: { breadcrumbs?: BreadcrumbItemType[] }) {
    return (
        <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b-2 border-black bg-[#fbf8f2] px-6 transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-12 md:px-4 dark:border-neutral-700 dark:bg-neutral-950">
            <div className="flex min-w-0 items-center gap-2 text-sm font-bold">
                <SidebarTrigger className="-ml-1 border-2 border-transparent hover:border-black hover:bg-amber-200 dark:hover:border-neutral-500 dark:hover:bg-neutral-800" />
                <Breadcrumbs breadcrumbs={breadcrumbs} />
            </div>

            <NotificationBell />
        </header>
    );
}
