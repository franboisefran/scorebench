import { Link } from '@inertiajs/react';
import { Trophy } from 'lucide-react';
import { type PropsWithChildren } from 'react';

interface AuthLayoutProps {
    name?: string;
    title?: string;
    description?: string;
}

export default function AuthSimpleLayout({ children, title, description }: PropsWithChildren<AuthLayoutProps>) {
    const headerLabel = title ? `SCOREBENCH // ${title}` : 'SCOREBENCH // ACESSO';

    return (
        <div className="flex min-h-svh flex-col items-center justify-center bg-(--nb-surface-muted) p-6 text-(--nb-ink) md:p-10">
            <div className="w-full max-w-md">
                <div className="nb-card overflow-hidden p-0">
                    <div className="flex items-center justify-between gap-2 border-b-2 border-black bg-[#fbf8f2] px-5 py-2 dark:border-neutral-700 dark:bg-neutral-900">
                        <span className="truncate font-mono text-[11px] font-black tracking-widest uppercase opacity-75">
                            {headerLabel}
                        </span>
                        <span className="size-2.5 shrink-0 rounded-full border border-black bg-amber-300" />
                    </div>

                    <div className="flex flex-col gap-6 p-6 sm:p-8">
                        <div className="flex flex-col items-center gap-4 border-b border-black/15 pb-5 dark:border-white/15">
                            <Link href={route('home')} className="inline-flex items-center gap-2.5">
                                <span className="nb-badge bg-amber-300 p-2 text-neutral-950">
                                    <Trophy className="size-5" />
                                </span>
                                <span className="text-xl font-black tracking-tight">ScoreBench</span>
                            </Link>

                            <div className="space-y-1.5 text-center">
                                <h1 className="text-2xl font-black tracking-tight">{title}</h1>
                                {description && <p className="text-sm leading-relaxed opacity-80">{description}</p>}
                            </div>
                        </div>

                        {children}
                    </div>
                </div>
            </div>
        </div>
    );
}