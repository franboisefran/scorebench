import { PaginationBar } from '@/components/scorebench/pagination-bar';
import { ChallengeStatusBadge } from '@/components/scorebench/status-badge';
import AppLayout from '@/layouts/app-layout';
import { formatDateTime } from '@/lib/scorebench';
import { type BreadcrumbItem } from '@/types';
import {
    type ChallengeAuditActorOption,
    type ChallengeAuditCategoryKey,
    type ChallengeAuditCategoryOption,
    type ChallengeAuditLogItem,
    type ChallengeStatus,
    type PaginatedResponse,
} from '@/types/scorebench';
import { Head, Link, router } from '@inertiajs/react';
import {
    ArrowLeft,
    Bot,
    ClipboardCheck,
    Download,
    FileText,
    GitCommitHorizontal,
    History,
    Search,
    ShieldCheck,
    UserRound,
    Users,
    X,
} from 'lucide-react';
import { type ReactNode, type SubmitEvent, useState } from 'react';

interface ChallengeAuditPageProps {
    challenge: {
        id: number;
        title: string;
        slug: string;
        status: ChallengeStatus;
        status_label: string;
    };
    auditLogs: PaginatedResponse<ChallengeAuditLogItem>;
    counts: Record<string, number>;
    categories: ChallengeAuditCategoryOption[];
    actors: ChallengeAuditActorOption[];
    hasSystemEvents: boolean;
    filters: {
        q: string;
        category: string;
        actor: string;
    };
}

const CATEGORY_VISUALS: Record<ChallengeAuditCategoryKey, { badgeBg: string; icon: ReactNode }> = {
    lifecycle: { badgeBg: 'bg-yellow-200 text-neutral-950', icon: <GitCommitHorizontal className="size-3.5" /> },
    governance: { badgeBg: 'bg-amber-200 text-neutral-950', icon: <FileText className="size-3.5" /> },
    board: { badgeBg: 'bg-violet-200 text-neutral-950', icon: <Users className="size-3.5" /> },
    homologation: { badgeBg: 'bg-emerald-200 text-neutral-950', icon: <ShieldCheck className="size-3.5" /> },
    allocation: { badgeBg: 'bg-sky-200 text-neutral-950', icon: <ClipboardCheck className="size-3.5" /> },
};

const METADATA_LABELS: Record<string, string> = {
    criteria_count: 'Critérios',
    evaluators_per_submission: 'Avaliadores por entrega',
    blind_review: 'Avaliação cega',
    source_challenge_slug: 'Desafio origem',
    amendment_number: 'Retificação',
    reason: 'Motivo',
    changed_fields: 'Campos alterados',
    status: 'Status',
    from_status: 'De',
    to_status: 'Para',
    closure_reason: 'Justificativa de encerramento',
    has_closure_document: 'Documento comprobatório',
    email: 'E-mail',
    invitee_name: 'Convidado(a)',
    created_account: 'Conta criada',
    expired_count: 'Convites expirados',
    emails: 'E-mails',
    submission_id: 'Submissão',
    submission_title: 'Entrega',
    action: 'Ação',
    decision: 'Decisão',
    notes: 'Observações',
    approved_count: 'Aprovadas em lote',
    assignments_created: 'Alocações criadas',
    evaluators_count: 'Avaliadores',
    evaluator: 'Avaliador(a)',
    from_evaluator: 'Avaliador(a) anterior',
    to_evaluator: 'Novo(a) avaliador(a)',
};

export default function ChallengeAuditPage({ challenge, auditLogs, counts, categories, actors, hasSystemEvents, filters }: ChallengeAuditPageProps) {
    const [searchInput, setSearchInput] = useState(filters.q);

    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Desafios', href: '/challenges' },
        { title: challenge.title, href: `/challenges/${challenge.slug}` },
        { title: 'Auditoria', href: `/challenges/${challenge.slug}/audit` },
    ];

    function applyFilters(next: Partial<{ q: string; category: string; actor: string; page: number }>): void {
        const params: Record<string, string | number> = {};
        const q = next.q !== undefined ? next.q.trim() : filters.q;
        const category = next.category !== undefined ? next.category : filters.category;
        const actor = next.actor !== undefined ? next.actor : filters.actor;

        if (q !== '') {
            params.q = q;
        }
        if (category !== 'all') {
            params.category = category;
        }
        if (actor !== 'all') {
            params.actor = actor;
        }
        if (next.page !== undefined && next.page > 1) {
            params.page = next.page;
        }

        router.get(`/challenges/${challenge.slug}/audit`, params, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });
    }

    function handleSearchSubmit(event: SubmitEvent<HTMLFormElement>): void {
        event.preventDefault();
        applyFilters({ q: searchInput, page: 1 });
    }

    function handleClearFilters(): void {
        setSearchInput('');
        router.get(`/challenges/${challenge.slug}/audit`, {}, { preserveState: true, preserveScroll: true, replace: true });
    }

    const hasActiveFilters = filters.q !== '' || filters.category !== 'all' || filters.actor !== 'all';

    const exportSearchParams = new URLSearchParams();
    if (filters.q !== '') {
        exportSearchParams.set('q', filters.q);
    }
    if (filters.category !== 'all') {
        exportSearchParams.set('category', filters.category);
    }
    if (filters.actor !== 'all') {
        exportSearchParams.set('actor', filters.actor);
    }
    const exportQuery = exportSearchParams.toString();
    const auditExportUrl = `/challenges/${challenge.slug}/exports/audit${exportQuery !== '' ? `?${exportQuery}` : ''}`;

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`Auditoria — ${challenge.title}`} />

            <div className="mx-auto w-full max-w-6xl space-y-6 p-4 md:p-6">
                <Link href={`/challenges/${challenge.slug}`} className="nb-back-link">
                    <ArrowLeft className="size-3.5" />
                    Voltar para o desafio
                </Link>

                <section className="nb-card overflow-hidden p-0">
                    <div className="nb-topbar">
                        <span className="font-mono text-[11px] font-black tracking-widest uppercase opacity-75">
                            SCOREBENCH // TRILHA DE AUDITORIA
                        </span>
                        <span className="font-mono text-[11px] font-bold opacity-60">/{challenge.slug}/audit</span>
                    </div>

                    <div className="space-y-4 p-5">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                    <ChallengeStatusBadge status={challenge.status} label={challenge.status_label} />
                                    <span className="font-mono text-xs font-bold opacity-70">{counts.all ?? 0} evento(s) registrado(s)</span>
                                </div>
                                <h1 className="text-xl font-black tracking-tight sm:text-2xl">{challenge.title}</h1>
                            </div>

                            <a href={auditExportUrl} className="nb-btn nb-btn-secondary text-xs">
                                <Download className="size-3.5" />
                                {hasActiveFilters ? 'Exportar filtro (.csv)' : 'Exportar CSV'}
                            </a>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            <button
                                type="button"
                                onClick={() => applyFilters({ category: 'all', page: 1 })}
                                className={`nb-tab px-3 py-1.5 text-xs ${filters.category === 'all' ? 'nb-tab-active' : ''}`}
                            >
                                Todas
                                <span className="ml-1.5 font-mono text-[11px] opacity-80">({counts.all ?? 0})</span>
                            </button>

                            {categories.map((category) => (
                                <button
                                    key={category.key}
                                    type="button"
                                    onClick={() => applyFilters({ category: category.key, page: 1 })}
                                    className={`nb-tab px-3 py-1.5 text-xs ${filters.category === category.key ? 'nb-tab-active' : ''}`}
                                >
                                    {category.label}
                                    <span className="ml-1.5 font-mono text-[11px] opacity-80">({counts[category.key] ?? 0})</span>
                                </button>
                            ))}
                        </div>

                        <form onSubmit={handleSearchSubmit} className="grid gap-3 md:grid-cols-[1fr_240px_auto]">
                            <div className="relative">
                                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 opacity-55" />
                                <input
                                    type="search"
                                    value={searchInput}
                                    onChange={(event) => setSearchInput(event.target.value)}
                                    placeholder="Buscar por resumo ou responsável..."
                                    className="nb-input w-full pl-9 text-sm"
                                />
                            </div>

                            <select
                                aria-label="Filtrar por responsável"
                                value={filters.actor}
                                onChange={(event) => applyFilters({ actor: event.target.value, page: 1 })}
                                className="nb-input text-sm"
                            >
                                <option value="all">Todos os responsáveis</option>
                                {hasSystemEvents && <option value="system">Sistema / Scheduler</option>}
                                {actors.map((actor) => (
                                    <option key={actor.id} value={actor.id}>
                                        {actor.name}
                                    </option>
                                ))}
                            </select>

                            <div className="flex items-center gap-2">
                                <button type="submit" className="nb-btn nb-btn-primary px-4 py-2 text-xs">
                                    Filtrar
                                </button>
                                {hasActiveFilters && (
                                    <button type="button" onClick={handleClearFilters} className="nb-btn nb-btn-secondary px-3 py-2 text-xs">
                                        <X className="size-3.5" />
                                        Limpar
                                    </button>
                                )}
                            </div>
                        </form>
                    </div>

                    {auditLogs.data.length === 0 ? (
                        <div className="border-t-2 border-black/15 px-5 py-12 text-center dark:border-white/15">
                            <History className="mx-auto mb-2 size-7 opacity-40" />
                            <p className="text-sm font-black">Nenhum registro de auditoria encontrado</p>
                            <p className="mt-1 text-xs opacity-70">
                                {hasActiveFilters
                                    ? 'Tente ajustar a busca ou limpar os filtros ativos'
                                    : 'As transições de status, decisões de homologação, convites e alocações aparecerão aqui automaticamente'}
                            </p>
                        </div>
                    ) : (
                        <ol className="divide-y-2 divide-black/15 border-t-2 border-black/15 dark:divide-white/15 dark:border-white/15">
                            {auditLogs.data.map((log) => {
                                const visual = CATEGORY_VISUALS[log.category] ?? {
                                    badgeBg: 'bg-zinc-200 text-neutral-950',
                                    icon: <History className="size-3.5" />,
                                };

                                const metadataEntries = Object.entries(log.metadata ?? {}).filter(
                                    ([key, value]) => key !== 'source_challenge_id' && value !== null && String(value).trim() !== '',
                                );

                                return (
                                    <li key={log.id} className="flex items-start gap-3.5 px-5 py-4">
                                        <span
                                            className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-xs border-2 border-black ${visual.badgeBg}`}
                                        >
                                            {visual.icon}
                                        </span>

                                        <div className="min-w-0 flex-1 space-y-2">
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <div className="flex flex-wrap items-center gap-1.5">
                                                    <span
                                                        className={`rounded-xs border border-black px-1.5 py-0.5 font-mono text-[10px] font-black uppercase ${visual.badgeBg}`}
                                                    >
                                                        {log.category_label}
                                                    </span>
                                                    <span className="text-xs font-black">{log.event_label}</span>
                                                </div>

                                                {log.created_at && (
                                                    <span className="font-mono text-[11px] font-bold opacity-65">
                                                        {formatDateTime(log.created_at)}
                                                    </span>
                                                )}
                                            </div>

                                            <p className="text-sm leading-snug font-semibold">{log.summary}</p>

                                            <div className="flex flex-wrap items-center gap-2 text-xs">
                                                <span className="inline-flex items-center gap-1 rounded-xs border border-black/30 bg-[#faf7f0] px-2 py-0.5 font-mono text-[11px] font-bold text-neutral-950 dark:border-neutral-600 dark:bg-neutral-800 dark:text-neutral-100">
                                                    {log.is_system ? <Bot className="size-3" /> : <UserRound className="size-3" />}
                                                    {log.actor_name}
                                                    {log.actor_role ? ` (${log.actor_role})` : ''}
                                                </span>

                                                {metadataEntries.map(([key, value]) => (
                                                    <span
                                                        key={key}
                                                        className="rounded-xs border border-black/20 bg-white px-2 py-0.5 font-mono text-[11px] text-neutral-800 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200"
                                                    >
                                                        <strong className="font-extrabold">{METADATA_LABELS[key] ?? key}:</strong>{' '}
                                                        {key === 'submission_id' ? `#${value}` : String(value)}
                                                    </span>
                                                ))}
                                            </div>
                                        </div>
                                    </li>
                                );
                            })}
                        </ol>
                    )}

                    <PaginationBar meta={auditLogs.meta} onPageChange={(page) => applyFilters({ page })} embedded />
                </section>
            </div>
        </AppLayout>
    );
}
