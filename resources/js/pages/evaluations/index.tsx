import { PaginationBar } from '@/components/scorebench/pagination-bar';
import { AssignmentStatusBadge, ChallengeStatusBadge } from '@/components/scorebench/status-badge';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { type AssignmentListItem, type AssignmentStatus, type PaginatedResponse } from '@/types/scorebench';
import { Head, Link, router } from '@inertiajs/react';
import { ArrowRight, CheckCircle2, ClipboardCheck, Clock, EyeOff, Search, User } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

interface EvaluationsIndexProps {
    assignments: PaginatedResponse<AssignmentListItem>;
    statusCounts: Record<'all' | AssignmentStatus, number>;
    filters: {
        search: string;
        status: 'all' | AssignmentStatus;
    };
}

type StatusFilter = 'all' | AssignmentStatus;

const breadcrumbs: BreadcrumbItem[] = [
    {
        title: 'Avaliações',
        href: '/evaluations',
    },
];

function formatScore(value: number | null): string {
    if (value === null) {
        return '—';
    }

    return Number(value.toFixed(4)).toLocaleString('pt-BR', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 4,
    });
}

function formatDateTime(iso: string): string {
    return new Intl.DateTimeFormat('pt-BR', {
        dateStyle: 'short',
        timeStyle: 'short',
    }).format(new Date(iso));
}

export default function EvaluationsIndex({ assignments, statusCounts, filters }: EvaluationsIndexProps) {
    const [searchInput, setSearchInput] = useState(filters.search);
    const [prevFilterSearch, setPrevFilterSearch] = useState(filters.search);
    const debounceRef = useRef<number | null>(null);

    if (filters.search !== prevFilterSearch) {
        setPrevFilterSearch(filters.search);
        setSearchInput(filters.search);
    }

    useEffect(() => {
        return () => {
            if (debounceRef.current !== null) {
                window.clearTimeout(debounceRef.current);
            }
        };
    }, []);

    function visitWithFilters(overrides: { search?: string; status?: StatusFilter; page?: number }): void {
        const nextSearch = (overrides.search ?? searchInput).trim();
        const nextStatus = overrides.status ?? filters.status;
        const nextPage = overrides.page ?? 1;

        const params: Record<string, string | number> = {};
        if (nextSearch !== '') {
            params.search = nextSearch;
        }
        if (nextStatus !== 'all') {
            params.status = nextStatus;
        }
        if (nextPage > 1) {
            params.page = nextPage;
        }

        router.get('/evaluations', params, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });
    }

    function cancelDebounce(): void {
        if (debounceRef.current !== null) {
            window.clearTimeout(debounceRef.current);
            debounceRef.current = null;
        }
    }

    function handleSearchChange(value: string): void {
        setSearchInput(value);
        cancelDebounce();
        debounceRef.current = window.setTimeout(() => {
            visitWithFilters({ search: value, page: 1 });
        }, 300);
    }

    function handleStatusChange(nextStatus: StatusFilter): void {
        cancelDebounce();
        visitWithFilters({ status: nextStatus, page: 1 });
    }

    function handleClearFilters(): void {
        cancelDebounce();
        setSearchInput('');
        visitWithFilters({ search: '', status: 'all', page: 1 });
    }

    const hasActiveFilters = filters.search !== '' || filters.status !== 'all';

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Avaliações" />

            <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-4 md:p-6">
                <div className="nb-card overflow-hidden p-0">
                    <div className="nb-topbar">
                        <span className="font-mono text-[11px] font-black tracking-widest uppercase opacity-75">SCOREBENCH // AVALIAÇÕES</span>
                        <span className="font-mono text-[11px] font-bold opacity-60">
                            {hasActiveFilters
                                ? `${assignments.meta.total} de ${statusCounts.all} atribuição(ões)`
                                : `${statusCounts.all} atribuição(ões)`}
                        </span>
                    </div>

                    <div className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                        <div>
                            <h1 className="text-2xl font-black tracking-tight sm:text-3xl">Avaliações</h1>
                            <p className="mt-1 text-sm opacity-80">
                                Gerencie submissões alocadas, lance notas por critério e consulte avaliações concluídas
                            </p>
                        </div>

                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                            <span className="nb-badge bg-orange-300">
                                <Clock className="size-3.5" />
                                {statusCounts.pending} pendente(s)
                            </span>
                            <span className="nb-badge bg-emerald-200">
                                <CheckCircle2 className="size-3.5" />
                                {statusCounts.completed} concluída(s)
                            </span>
                        </div>
                    </div>
                </div>

                {(statusCounts.all > 0 || hasActiveFilters) && (
                    <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                        <div className="flex flex-wrap items-center gap-2">
                            <button
                                type="button"
                                onClick={() => handleStatusChange('all')}
                                className={`nb-tab ${filters.status === 'all' ? 'nb-tab-active' : ''}`}
                            >
                                Todas ({statusCounts.all})
                            </button>
                            <button
                                type="button"
                                onClick={() => handleStatusChange('pending')}
                                className={`nb-tab ${filters.status === 'pending' ? 'nb-tab-active' : ''}`}
                            >
                                Pendentes ({statusCounts.pending})
                            </button>
                            <button
                                type="button"
                                onClick={() => handleStatusChange('completed')}
                                className={`nb-tab ${filters.status === 'completed' ? 'nb-tab-active' : ''}`}
                            >
                                Concluídas ({statusCounts.completed})
                            </button>
                        </div>

                        <div className="relative w-full md:w-72">
                            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 opacity-55" />
                            <input
                                type="search"
                                value={searchInput}
                                onChange={(e) => handleSearchChange(e.target.value)}
                                placeholder="Buscar por desafio ou submissão..."
                                className="nb-input py-1.5 pl-9 text-xs"
                            />
                        </div>
                    </div>
                )}

                {assignments.data.length === 0 ? (
                    <div className="flex flex-col items-center justify-center gap-3 rounded-md border-2 border-dashed border-black/35 bg-[#faf7f0] px-6 py-12 text-center dark:border-neutral-600 dark:bg-neutral-900/50">
                        <div className="flex size-12 items-center justify-center rounded-md border-2 border-black bg-[#faf7f0] text-neutral-950 shadow-[2px_2px_0_0_#000]">
                            <ClipboardCheck className="size-6" />
                        </div>
                        <h2 className="text-lg font-black">Nenhuma avaliação encontrada</h2>
                        <p className="max-w-md text-sm opacity-75">
                            {statusCounts.all === 0
                                ? 'Ainda não há alocações de avaliação registradas para este perfil'
                                : 'Não existem avaliações para os filtros aplicados'}
                        </p>
                        {hasActiveFilters && (
                            <button type="button" onClick={handleClearFilters} className="cursor-pointer text-xs font-extrabold uppercase underline">
                                Limpar filtros
                            </button>
                        )}
                    </div>
                ) : (
                    <>
                        <div className="grid gap-4 md:grid-cols-2">
                            {assignments.data.map((assignment) => (
                                <Link
                                    key={assignment.id}
                                    href={`/evaluations/${assignment.id}`}
                                    className="nb-card-interactive flex flex-col justify-between gap-4 p-5"
                                >
                                    <div className="flex flex-col gap-3">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <AssignmentStatusBadge status={assignment.status} label={assignment.status_label} />
                                                {assignment.is_blind && (
                                                    <span className="nb-badge bg-sky-200">
                                                        <EyeOff className="size-3" />
                                                        Cega
                                                    </span>
                                                )}
                                            </div>
                                            <ChallengeStatusBadge status={assignment.challenge.status} label={assignment.challenge.status_label} />
                                        </div>

                                        <div>
                                            <p className="text-xs font-extrabold uppercase opacity-70">{assignment.challenge.title}</p>
                                            <h2 className="mt-0.5 text-lg leading-snug font-black">{assignment.submission.title}</h2>
                                        </div>

                                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold opacity-80">
                                            <span className="inline-flex items-center gap-1">
                                                {assignment.is_blind ? <EyeOff className="size-3.5" /> : <User className="size-3.5" />}
                                                Candidato: {assignment.submission.candidate_name}
                                            </span>
                                            <span>Avaliador: {assignment.evaluator.name}</span>
                                        </div>
                                    </div>

                                    <div className="flex flex-wrap items-center justify-between gap-3 border-t-2 border-dashed border-current/20 pt-3">
                                        <div className="text-xs font-bold">
                                            {assignment.status === 'completed' ? (
                                                <span className="nb-code">Nota: {formatScore(assignment.computed_score)}</span>
                                            ) : (
                                                <span className="opacity-75">Enviada em {formatDateTime(assignment.submission.submitted_at)}</span>
                                            )}
                                        </div>

                                        <span className="inline-flex items-center gap-1 text-xs font-extrabold uppercase">
                                            {assignment.status === 'pending' ? 'Avaliar' : 'Ver detalhes'}
                                            <ArrowRight className="size-3.5" />
                                        </span>
                                    </div>
                                </Link>
                            ))}
                        </div>

                        <PaginationBar meta={assignments.meta} onPageChange={(page) => visitWithFilters({ page })} />
                    </>
                )}
            </div>
        </AppLayout>
    );
}
