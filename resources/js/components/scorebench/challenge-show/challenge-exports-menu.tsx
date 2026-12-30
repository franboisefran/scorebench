import { ChevronDown, ClipboardList, Download, FileSpreadsheet, History, Trophy, Users } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

interface ChallengeExportsMenuProps {
    slug: string;
    isBlindActive: boolean;
}

export function ChallengeExportsMenu({ slug, isBlindActive }: ChallengeExportsMenuProps) {
    const [open, setOpen] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!open) {
            return;
        }

        function handleOutsideClick(event: MouseEvent): void {
            if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
                setOpen(false);
            }
        }

        function handleKeyDown(event: KeyboardEvent): void {
            if (event.key === 'Escape') {
                setOpen(false);
            }
        }

        document.addEventListener('mousedown', handleOutsideClick);
        document.addEventListener('keydown', handleKeyDown);

        return () => {
            document.removeEventListener('mousedown', handleOutsideClick);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [open]);

    const items = [
        {
            label: 'Inscritos (.csv)',
            description: 'Lista de inscritos e status de entrega',
            href: `/challenges/${slug}/exports/enrollments`,
            icon: <Users className="size-3.5 shrink-0" />,
        },
        {
            label: 'Submissões e homologação (.csv)',
            description: 'Decisões, prazos e histórico de recursos',
            href: `/challenges/${slug}/exports/submissions`,
            icon: <FileSpreadsheet className="size-3.5 shrink-0" />,
        },
        {
            label: 'Matriz de avaliações (.csv)',
            description: isBlindActive
                ? 'Notas por avaliador e critério (identidade oculta — Blind Review)'
                : 'Notas por avaliador, critério e divergência',
            href: `/challenges/${slug}/exports/evaluations`,
            icon: <ClipboardList className="size-3.5 shrink-0" />,
        },
        {
            label: 'Ranking consolidado (.csv)',
            description: 'Classificação final, médias e nota de corte',
            href: `/challenges/${slug}/ranking/csv`,
            icon: <Trophy className="size-3.5 shrink-0" />,
        },
        {
            label: 'Trilha de auditoria (.csv)',
            description: 'Eventos administrativos e transições do desafio',
            href: `/challenges/${slug}/exports/audit`,
            icon: <History className="size-3.5 shrink-0" />,
        },
    ];

    return (
        <div ref={containerRef} className="relative">
            <button
                type="button"
                aria-expanded={open}
                aria-haspopup="menu"
                onClick={() => setOpen((prev) => !prev)}
                className="nb-btn nb-btn-secondary text-xs"
            >
                <Download className="size-3.5" />
                Exportar CSV
                <ChevronDown className={`size-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
            </button>

            {open && (
                <div
                    role="menu"
                    className="absolute right-0 z-30 mt-2 w-72 overflow-hidden rounded-sm border-2 border-black bg-white shadow-[4px_4px_0_0_#000] dark:border-neutral-700 dark:bg-neutral-900 dark:shadow-[4px_4px_0_0_#000]"
                >
                    <div className="border-b-2 border-black bg-[#faf7f0] px-3 py-2 font-mono text-[10px] font-black tracking-wider text-neutral-950 uppercase dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100">
                        Planilhas operacionais (UTF-8)
                    </div>

                    <div className="divide-y divide-black/15 dark:divide-white/15">
                        {items.map((item) => (
                            <a
                                key={item.href}
                                href={item.href}
                                role="menuitem"
                                onClick={() => setOpen(false)}
                                className="flex items-start gap-2.5 px-3 py-2.5 text-left transition-colors hover:bg-amber-100/80 dark:hover:bg-neutral-800"
                            >
                                <span className="mt-0.5 text-neutral-900 dark:text-neutral-100">{item.icon}</span>
                                <span className="min-w-0">
                                    <span className="block text-xs font-black">{item.label}</span>
                                    <span className="block text-[11px] leading-snug opacity-70">{item.description}</span>
                                </span>
                            </a>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}
