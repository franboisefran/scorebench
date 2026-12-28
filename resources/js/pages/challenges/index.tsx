import { PaginationBar } from '@/components/scorebench/pagination-bar';
import { PendingInvitationsPanel } from '@/components/scorebench/pending-invitations-panel';
import { AppealStatusBadge, ChallengeStatusBadge, HomologationStatusBadge } from '@/components/scorebench/status-badge';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { type ChallengeListItem, type ChallengeStatus, type EvaluatorPendingInvitation, type PaginatedResponse } from '@/types/scorebench';
import { Head, Link, router } from '@inertiajs/react';
import { ArrowRight, CalendarClock, EyeOff, FileText, ListChecks, Lock, Paperclip, Plus, Search, Trophy, Users } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

interface ChallengesIndexProps {
    challenges: PaginatedResponse<ChallengeListItem>;
    statusCounts: Record<'all' | ChallengeStatus, number>;
    filters: {
        search: string;
        status: 'all' | ChallengeStatus;
        blind: boolean;
    };
    pendingInvitations?: EvaluatorPendingInvitation[];
    canCreate: boolean;
}

const breadcrumbs: BreadcrumbItem[] = [
    {
        title: 'Desafios',
        href: '/challenges',
    },
];

const STATUS_FILTER_OPTIONS: Array<{ value: 'all' | ChallengeStatus; label: string }> = [
    { value: 'all', label: 'Todos' },
    { value: 'open', label: 'Abertos' },
    { value: 'evaluating', label: 'Em avaliação' },
    { value: 'draft', label: 'Rascunhos' },
    { value: 'closed', label: 'Encerrados' },
];

function pluralize(count: number, singular: string, plural: string): string {
    return `${count} ${count === 1 ? singular : plural}`;
}

function formatDeadline(iso: string): string {
    return new Intl.DateTimeFormat('pt-BR', {
        dateStyle: 'short',
        timeStyle: 'short',
    }).format(new Date(iso));
}

function formatShortDate(iso: string): string {
    return new Intl.DateTimeFormat('pt-BR', {
        dateStyle: 'short',
    }).format(new Date(iso));
}

export default function ChallengesIndex({ challenges, statusCounts, filters, pendingInvitations = [], canCreate }: ChallengesIndexProps) {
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

    function visitWithFilters(overrides: { search?: string; status?: 'all' | ChallengeStatus; blind?: boolean; page?: number }): void {
        const nextSearch = (overrides.search ?? searchInput).trim();
        const nextStatus = overrides.status ?? filters.status;
        const nextBlind = overrides.blind ?? filters.blind;
        const nextPage = overrides.page ?? 1;

        const params: Record<string, string | number> = {};
        if (nextSearch !== '') {
            params.search = nextSearch;
        }
        if (nextStatus !== 'all') {
            params.status = nextStatus;
        }
        if (nextBlind) {
            params.blind = 1;
        }
        if (nextPage > 1) {
            params.page = nextPage;
        }

        router.get('/challenges', params, {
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

    function handleStatusChange(nextStatus: 'all' | ChallengeStatus): void {
        cancelDebounce();
        visitWithFilters({ status: nextStatus, page: 1 });
    }

    function handleToggleBlind(): void {
        cancelDebounce();
        visitWithFilters({ blind: !filters.blind, page: 1 });
    }

    function handleClearFilters(): void {
        cancelDebounce();
        setSearchInput('');
        visitWithFilters({ search: '', status: 'all', blind: false, page: 1 });
    }

    const availableFilters = STATUS_FILTER_OPTIONS.filter(
        (option) => option.value === 'all' || statusCounts[option.value] > 0 || filters.status === option.value,
    );

    const hasActiveFilters = filters.search !== '' || filters.status !== 'all' || filters.blind;

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Desafios" />

            <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-4 md:p-6">
                {/* Cabeçalho editorial */}
                <div className="nb-card overflow-hidden p-0">
                    <div className="nb-topbar">
                        <span className="font-mono text-[11px] font-black tracking-widest uppercase opacity-75">SCOREBENCH // DESAFIOS</span>
                        <span className="font-mono text-[11px] font-bold opacity-60">
                            {hasActiveFilters
                                ? `${challenges.meta.total} de ${pluralize(statusCounts.all, 'desafio', 'desafios')}`
                                : pluralize(statusCounts.all, 'desafio', 'desafios')}
                        </span>
                    </div>

                    <div className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                        <div>
                            <h1 className="text-2xl font-black tracking-tight sm:text-3xl">Desafios</h1>
                            <p className="mt-1 text-sm opacity-80">Acompanhe desafios ativos, critérios de pontuação e resultados por etapa</p>
                        </div>

                        {canCreate && (
                            <Link href="/challenges/create" className="nb-btn nb-btn-info shrink-0 whitespace-nowrap">
                                <Plus className="size-4" />
                                Novo desafio
                            </Link>
                        )}
                    </div>
                </div>

                {/* Convites pendentes para o avaliador */}
                <PendingInvitationsPanel invitations={pendingInvitations} />

                {/* Barra de busca e filtros */}
                {(statusCounts.all > 0 || hasActiveFilters) && (
                    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                        <div className="flex flex-wrap items-center gap-2">
                            {availableFilters.map((tab) => (
                                <button
                                    key={tab.value}
                                    type="button"
                                    onClick={() => handleStatusChange(tab.value)}
                                    className={`nb-tab ${filters.status === tab.value ? 'nb-tab-active' : ''}`}
                                >
                                    <span>{tab.label}</span>
                                    <span className="font-mono text-[10px] opacity-70">{statusCounts[tab.value]}</span>
                                </button>
                            ))}

                            <button
                                type="button"
                                onClick={handleToggleBlind}
                                aria-pressed={filters.blind}
                                className={`nb-tab ${filters.blind ? 'nb-tab-active' : ''}`}
                            >
                                <EyeOff className="size-3.5" />
                                <span>Avaliação cega</span>
                            </button>
                        </div>

                        <div className="relative w-full lg:w-72">
                            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 opacity-55" />
                            <input
                                type="search"
                                value={searchInput}
                                onChange={(e) => handleSearchChange(e.target.value)}
                                placeholder="Buscar por título, trilha ou slug..."
                                className="nb-input py-1.5 pl-9 text-xs"
                            />
                        </div>
                    </div>
                )}

                {statusCounts.all === 0 ? (
                    <div className="flex flex-col items-center justify-center gap-3 rounded-md border-2 border-dashed border-black/35 bg-[#faf7f0] px-6 py-12 text-center dark:border-neutral-600 dark:bg-neutral-900/50">
                        <div className="flex size-12 items-center justify-center rounded-md border-2 border-black bg-[#faf7f0] text-neutral-950 shadow-[2px_2px_0_0_#000]">
                            <Trophy className="size-6" />
                        </div>
                        <div className="space-y-1">
                            <h2 className="text-lg font-black">Nenhum desafio disponível</h2>
                            <p className="max-w-md text-sm opacity-75">
                                {canCreate
                                    ? 'Crie o primeiro desafio definindo os critérios, a fórmula de cálculo e os convites da banca'
                                    : 'Ainda não há desafios confirmados para o seu perfil neste momento'}
                            </p>
                        </div>
                        {canCreate && (
                            <Link href="/challenges/create" className="nb-btn nb-btn-info mt-2">
                                <Plus className="size-4" />
                                Criar desafio
                            </Link>
                        )}
                    </div>
                ) : challenges.data.length === 0 ? (
                    <div className="flex flex-col items-center justify-center gap-2 rounded-md border-2 border-dashed border-black/35 bg-[#faf7f0] px-6 py-10 text-center dark:border-neutral-600 dark:bg-neutral-900/50">
                        <p className="text-sm font-extrabold">Nenhum desafio encontrado para os filtros aplicados</p>
                        <button type="button" onClick={handleClearFilters} className="cursor-pointer text-xs font-extrabold uppercase underline">
                            Limpar filtros
                        </button>
                    </div>
                ) : (
                    <>
                        <div className="grid gap-5 md:grid-cols-2">
                            {challenges.data.map((challenge) => (
                                <Link
                                    key={challenge.id}
                                    href={`/challenges/${challenge.slug}`}
                                    className="nb-card-interactive flex flex-col justify-between overflow-hidden p-0"
                                >
                                    <div className="nb-topbar flex-nowrap gap-3">
                                        <span className="min-w-0 flex-1 truncate font-mono text-[11px] font-black tracking-wider uppercase opacity-70">
                                            /{challenge.slug}
                                        </span>
                                        <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
                                            {challenge.my_homologation_status && (
                                                <HomologationStatusBadge
                                                    status={challenge.my_homologation_status}
                                                    label={challenge.my_homologation_status_label ?? challenge.my_homologation_status}
                                                />
                                            )}
                                            {challenge.my_appeal_status && challenge.my_appeal_status !== 'none' && (
                                                <AppealStatusBadge
                                                    status={challenge.my_appeal_status}
                                                    label={challenge.my_appeal_status_label ?? challenge.my_appeal_status}
                                                />
                                            )}
                                            <ChallengeStatusBadge status={challenge.status} label={challenge.status_label} />
                                        </div>
                                    </div>

                                    <div className="flex flex-1 flex-col justify-between gap-4 p-5">
                                        <div className="flex flex-col gap-2.5">
                                            {(challenge.track ||
                                                challenge.difficulty_label ||
                                                challenge.has_briefing ||
                                                challenge.blind_review ||
                                                (challenge.status === 'closed' && challenge.closed_at)) && (
                                                <div className="flex flex-wrap items-center justify-between gap-2">
                                                    <div className="flex flex-wrap items-center gap-1.5">
                                                        {challenge.track && (
                                                            <span className="rounded-sm border border-black/50 bg-[#faf7f0] px-1.5 py-0.5 text-[10px] font-black text-neutral-950 uppercase dark:border-neutral-600 dark:bg-neutral-800 dark:text-neutral-100">
                                                                {challenge.track}
                                                            </span>
                                                        )}
                                                        {challenge.difficulty_label && (
                                                            <span className="rounded-sm border border-black/50 bg-[#faf7f0] px-1.5 py-0.5 text-[10px] font-black text-neutral-950 uppercase dark:border-neutral-600 dark:bg-neutral-800 dark:text-neutral-100">
                                                                {challenge.difficulty_label}
                                                            </span>
                                                        )}
                                                        {challenge.has_briefing && (
                                                            <span className="inline-flex items-center gap-1 rounded-sm border border-black/50 bg-[#faf7f0] px-1.5 py-0.5 text-[10px] font-black text-neutral-950 uppercase dark:border-neutral-600 dark:bg-neutral-800 dark:text-neutral-100">
                                                                <Paperclip className="size-2.5" />
                                                                Edital
                                                            </span>
                                                        )}
                                                        {challenge.blind_review && (
                                                            <span className="inline-flex items-center gap-1 rounded-sm border border-black/50 bg-sky-200 px-1.5 py-0.5 text-[10px] font-black text-neutral-950 uppercase">
                                                                <EyeOff className="size-2.5" />
                                                                Cega
                                                            </span>
                                                        )}
                                                    </div>

                                                    {challenge.status === 'closed' && challenge.closed_at && (
                                                        <span className="ml-auto inline-flex items-center gap-1 font-mono text-[11px] font-bold opacity-65">
                                                            <Lock className="size-3" />
                                                            Encerrado em {formatShortDate(challenge.closed_at)}
                                                        </span>
                                                    )}
                                                </div>
                                            )}

                                            <h2 className="text-lg leading-snug font-black">{challenge.title}</h2>

                                            {challenge.description && <p className="line-clamp-2 text-sm opacity-80">{challenge.description}</p>}

                                            {challenge.allowed_languages.length > 0 && (
                                                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                                                    {challenge.allowed_languages.slice(0, 4).map((lang) => (
                                                        <span
                                                            key={lang}
                                                            className="rounded-sm border border-black/30 bg-[#faf7f0] px-1.5 py-0.5 font-mono text-[11px] font-bold text-neutral-950 dark:border-neutral-600 dark:bg-neutral-800 dark:text-neutral-100"
                                                        >
                                                            {lang}
                                                        </span>
                                                    ))}
                                                    {challenge.allowed_languages.length > 4 && (
                                                        <span className="font-mono text-[11px] font-bold opacity-65">
                                                            +{challenge.allowed_languages.length - 4}
                                                        </span>
                                                    )}
                                                </div>
                                            )}

                                            {challenge.submission_deadline && (
                                                <p className="inline-flex items-center gap-1.5 text-xs font-bold opacity-75">
                                                    <CalendarClock className="size-3.5" />
                                                    Prazo: {formatDeadline(challenge.submission_deadline)}
                                                </p>
                                            )}
                                        </div>

                                        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-black/15 pt-3.5 text-xs font-bold dark:border-white/15">
                                            <div className="flex flex-wrap items-center gap-3.5">
                                                <span className="inline-flex items-center gap-1.5">
                                                    <ListChecks className="size-3.5 opacity-75" />
                                                    {pluralize(challenge.criteria_count, 'critério', 'critérios')}
                                                </span>
                                                <span className="inline-flex items-center gap-1.5">
                                                    <FileText className="size-3.5 opacity-75" />
                                                    {pluralize(challenge.submissions_count, 'submissão', 'submissões')}
                                                </span>
                                                <span className="inline-flex items-center gap-1.5">
                                                    <Users className="size-3.5 opacity-75" />
                                                    {pluralize(challenge.evaluators_count, 'avaliador', 'avaliadores')}
                                                </span>
                                            </div>

                                            <span className="inline-flex items-center gap-1 font-extrabold uppercase">
                                                Abrir
                                                <ArrowRight className="size-3.5" />
                                            </span>
                                        </div>
                                    </div>
                                </Link>
                            ))}
                        </div>

                        <PaginationBar meta={challenges.meta} onPageChange={(page) => visitWithFilters({ page })} />
                    </>
                )}
            </div>
        </AppLayout>
    );
}
