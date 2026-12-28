import { type PaginationMeta } from '@/types/scorebench';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PaginationBarProps {
    meta: PaginationMeta;
    onPageChange: (page: number) => void;
    embedded?: boolean;
}

function buildPageRange(currentPage: number, lastPage: number): Array<number | 'ellipsis'> {
    if (lastPage <= 7) {
        return Array.from({ length: lastPage }, (_, index) => index + 1);
    }

    const pages: Array<number | 'ellipsis'> = [1];
    const start = Math.max(2, currentPage - 1);
    const end = Math.min(lastPage - 1, currentPage + 1);

    if (start > 2) {
        pages.push('ellipsis');
    }

    for (let page = start; page <= end; page += 1) {
        pages.push(page);
    }

    if (end < lastPage - 1) {
        pages.push('ellipsis');
    }

    pages.push(lastPage);

    return pages;
}

export function PaginationBar({ meta, onPageChange, embedded = false }: PaginationBarProps) {
    if (meta.last_page <= 1) {
        return null;
    }

    const pages = buildPageRange(meta.current_page, meta.last_page);
    const containerClass = embedded
        ? 'flex flex-wrap items-center justify-between gap-3 border-t-2 border-black/15 bg-[#faf7f0] px-4 py-3 sm:px-5 dark:border-white/15 dark:bg-neutral-900'
        : 'nb-card flex flex-wrap items-center justify-between gap-3 bg-[#faf7f0] px-4 py-3 sm:px-5 dark:bg-neutral-900';

    return (
        <nav aria-label="Paginação" className={containerClass}>
            <p className="font-mono text-xs font-bold opacity-75">
                Mostrando {meta.from ?? 0}–{meta.to ?? 0} de {meta.total}
            </p>

            <div className="flex flex-wrap items-center gap-1.5">
                <button
                    type="button"
                    disabled={meta.current_page <= 1}
                    onClick={() => onPageChange(meta.current_page - 1)}
                    className="nb-btn nb-btn-secondary px-2.5 py-1 text-xs disabled:opacity-45"
                >
                    <ChevronLeft className="size-3.5" />
                    Anterior
                </button>

                <div className="hidden items-center gap-1 sm:flex">
                    {pages.map((item, index) =>
                        item === 'ellipsis' ? (
                            <span key={`ellipsis-${index}`} className="px-1.5 font-mono text-xs font-black opacity-60">
                                …
                            </span>
                        ) : (
                            <button
                                key={item}
                                type="button"
                                aria-current={item === meta.current_page ? 'page' : undefined}
                                onClick={() => onPageChange(item)}
                                className={`nb-tab min-w-8 justify-center px-2 py-1 font-mono text-xs ${
                                    item === meta.current_page ? 'nb-tab-active' : ''
                                }`}
                            >
                                {item}
                            </button>
                        ),
                    )}
                </div>

                <span className="px-1 font-mono text-xs font-black sm:hidden">
                    {meta.current_page} / {meta.last_page}
                </span>

                <button
                    type="button"
                    disabled={meta.current_page >= meta.last_page}
                    onClick={() => onPageChange(meta.current_page + 1)}
                    className="nb-btn nb-btn-secondary px-2.5 py-1 text-xs disabled:opacity-45"
                >
                    Próxima
                    <ChevronRight className="size-3.5" />
                </button>
            </div>
        </nav>
    );
}
