import { Link } from '@inertiajs/react';
import { Trophy } from 'lucide-react';
import { type PropsWithChildren } from 'react';

interface AuthLayoutProps {
    name?: string;
    title?: string;
    description?: string;
}

export default function AuthSimpleLayout({ children, title, description }: PropsWithChildren<AuthLayoutProps>) {
    return (
        <div className="flex min-h-svh flex-col items-center justify-center bg-[var(--nb-surface-muted)] p-6 text-[var(--nb-ink)] md:p-10">
            <div className="w-full max-w-md">
                <div className="nb-card flex flex-col gap-6 p-6 sm:p-8">
                    <div className="flex flex-col items-center gap-4">
                        <Link href={route('home')} className="inline-flex items-center gap-2.5">
                            <span className="nb-badge bg-yellow-300 p-2 text-neutral-950">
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
    );
}