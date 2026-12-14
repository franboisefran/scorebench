import { Appearance, useAppearance } from '@/hooks/use-appearance';
import { cn } from '@/lib/utils';
import { LucideIcon, Monitor, Moon, Sun } from 'lucide-react';
import { HTMLAttributes } from 'react';

export default function AppearanceToggleTab({ className = '', ...props }: HTMLAttributes<HTMLDivElement>) {
    const { appearance, updateAppearance } = useAppearance();

    const tabs: { value: Appearance; icon: LucideIcon; label: string }[] = [
        { value: 'light', icon: Sun, label: 'Claro' },
        { value: 'dark', icon: Moon, label: 'Escuro' },
        { value: 'system', icon: Monitor, label: 'Sistema' },
    ];

    return (
        <div
            className={cn(
                'inline-flex flex-wrap gap-2 border-2 border-[var(--nb-ink)] bg-[var(--nb-paper)] p-1.5 shadow-[3px_3px_0_0_var(--nb-ink)]',
                className,
            )}
            {...props}
        >
            {tabs.map(({ value, icon: Icon, label }) => (
                <button
                    key={value}
                    type="button"
                    onClick={() => updateAppearance(value)}
                    className={cn(
                        'flex cursor-pointer items-center gap-1.5 border-2 px-3.5 py-1.5 text-sm font-extrabold transition-colors',
                        appearance === value
                            ? 'border-[var(--nb-ink)] bg-amber-300 text-neutral-950 shadow-[2px_2px_0_0_var(--nb-ink)]'
                            : 'border-transparent hover:border-[var(--nb-ink)]',
                    )}
                >
                    <Icon className="size-4" />
                    <span>{label}</span>
                </button>
            ))}
        </div>
    );
}
