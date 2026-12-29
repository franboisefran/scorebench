import { PaginationBar } from '@/components/scorebench/pagination-bar';
import AppLayout from '@/layouts/app-layout';
import { formatDateTime } from '@/lib/scorebench';
import { type BreadcrumbItem } from '@/types';
import { type FailedQueueJobItem, type PaginatedResponse, type PendingQueueJobItem } from '@/types/scorebench';
import { Head, router } from '@inertiajs/react';
import { Activity, AlertTriangle, CheckCircle2, Clock, RefreshCw, RotateCcw, Search, Trash2, X } from 'lucide-react';
import { SubmitEvent, useState } from 'react';

interface QueueMonitorProps {
    metrics: {
        connection: string;
        pending: number;
        reserved: number;
        failed: number;
    };
    pendingJobs: PendingQueueJobItem[];
    failedJobs: PaginatedResponse<FailedQueueJobItem>;
    queues: string[];
    filters: {
        q: string;
        queue: string;
    };
}

const breadcrumbs: BreadcrumbItem[] = [
    {
        title: 'Saúde das filas',
        href: '/queues',
    },
];

export default function QueueMonitorIndex({ metrics, pendingJobs, failedJobs, queues, filters }: QueueMonitorProps) {
    const [searchInput, setSearchInput] = useState(filters.q);
    const [busyAction, setBusyAction] = useState(false);
    const [confirmingFlush, setConfirmingFlush] = useState(false);

    function applyFilters(next: Partial<{ q: string; queue: string; page: number }>): void {
        const params: Record<string, string | number> = {};
        const q = next.q !== undefined ? next.q.trim() : filters.q;
        const queue = next.queue !== undefined ? next.queue : filters.queue;

        if (q !== '') {
            params.q = q;
        }
        if (queue !== 'all') {
            params.queue = queue;
        }
        if (next.page !== undefined && next.page > 1) {
            params.page = next.page;
        }

        router.get('/queues', params, {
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
        router.get('/queues', {}, { preserveState: true, preserveScroll: true, replace: true });
    }

    function handleRefresh(): void {
        router.reload();
    }

    function handleRetry(uuid: string): void {
        router.post(
            `/queues/failed/${uuid}/retry`,
            {},
            {
                preserveScroll: true,
                onStart: () => setBusyAction(true),
                onFinish: () => setBusyAction(false),
            },
        );
    }

    function handleRetryAll(): void {
        router.post(
            '/queues/failed/retry-all',
            {},
            {
                preserveScroll: true,
                onStart: () => setBusyAction(true),
                onFinish: () => setBusyAction(false),
            },
        );
    }

    function handleDestroy(uuid: string): void {
        router.delete(`/queues/failed/${uuid}`, {
            preserveScroll: true,
            onStart: () => setBusyAction(true),
            onFinish: () => setBusyAction(false),
        });
    }

    function handleFlush(): void {
        router.delete('/queues/failed/flush', {
            preserveScroll: true,
            onStart: () => setBusyAction(true),
            onFinish: () => {
                setBusyAction(false);
                setConfirmingFlush(false);
            },
        });
    }

    const hasActiveFilters = filters.q !== '' || filters.queue !== 'all';

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Saúde das filas" />

            <div className="mx-auto w-full max-w-6xl space-y-6 p-4 md:p-6">
                <section className="nb-card overflow-hidden p-0">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-black bg-[#fbf8f2] px-5 py-3 dark:border-neutral-700 dark:bg-neutral-900">
                        <span className="font-mono text-xs font-black tracking-widest uppercase">SCOREBENCH // SAÚDE DAS FILAS</span>
                        <div className="flex flex-wrap items-center gap-2">
                            <button type="button" onClick={handleRefresh} className="nb-btn nb-btn-secondary px-3 py-1.5 text-xs">
                                <RefreshCw className="size-3.5" />
                                Atualizar
                            </button>
                            {metrics.failed > 0 && (
                                <button
                                    type="button"
                                    disabled={busyAction}
                                    onClick={handleRetryAll}
                                    className="nb-btn nb-btn-primary px-3 py-1.5 text-xs"
                                >
                                    <RotateCcw className="size-3.5" />
                                    Reprocessar todos ({metrics.failed})
                                </button>
                            )}
                            {metrics.failed > 0 &&
                                (confirmingFlush ? (
                                    <div className="flex items-center gap-1.5">
                                        <button
                                            type="button"
                                            disabled={busyAction}
                                            onClick={handleFlush}
                                            className="nb-btn border-black bg-rose-300 px-3 py-1.5 text-xs text-neutral-950 hover:bg-rose-400"
                                        >
                                            Confirmar limpeza
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setConfirmingFlush(false)}
                                            className="nb-btn nb-btn-secondary px-2.5 py-1.5 text-xs"
                                        >
                                            Cancelar
                                        </button>
                                    </div>
                                ) : (
                                    <button
                                        type="button"
                                        disabled={busyAction}
                                        onClick={() => setConfirmingFlush(true)}
                                        className="nb-btn nb-btn-secondary px-3 py-1.5 text-xs"
                                    >
                                        <Trash2 className="size-3.5" />
                                        Limpar falhos
                                    </button>
                                ))}
                        </div>
                    </div>

                    <div className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
                        <div className="rounded-md border-2 border-black bg-[#faf7f0] p-4 dark:border-neutral-700 dark:bg-neutral-900">
                            <p className="font-mono text-[11px] font-bold uppercase opacity-70">Driver ativo</p>
                            <p className="mt-1 flex items-center gap-2 font-mono text-xl font-black uppercase">
                                <Activity className="size-4" />
                                {metrics.connection}
                            </p>
                        </div>

                        <div className="rounded-md border-2 border-black bg-sky-100 p-4 text-neutral-950">
                            <p className="font-mono text-[11px] font-bold uppercase opacity-75">Jobs pendentes</p>
                            <p className="mt-1 font-mono text-2xl font-black">{metrics.pending}</p>
                        </div>

                        <div className="rounded-md border-2 border-black bg-amber-100 p-4 text-neutral-950">
                            <p className="font-mono text-[11px] font-bold uppercase opacity-75">Em processamento</p>
                            <p className="mt-1 font-mono text-2xl font-black">{metrics.reserved}</p>
                        </div>

                        <div
                            className={`rounded-md border-2 border-black p-4 text-neutral-950 ${
                                metrics.failed > 0 ? 'bg-rose-200' : 'bg-emerald-200'
                            }`}
                        >
                            <p className="font-mono text-[11px] font-bold uppercase opacity-75">Jobs falhos</p>
                            <p className="mt-1 font-mono text-2xl font-black">{metrics.failed}</p>
                        </div>
                    </div>
                </section>

                <section className="nb-card overflow-hidden p-0">
                    <div className="flex items-center justify-between gap-2 border-b-2 border-black bg-[#fbf8f2] px-5 py-3 dark:border-neutral-700 dark:bg-neutral-900">
                        <span className="font-mono text-xs font-black tracking-widest uppercase">
                            FILA PENDENTE ({pendingJobs.length}
                            {metrics.pending > pendingJobs.length ? ` de ${metrics.pending}` : ''})
                        </span>
                    </div>

                    {pendingJobs.length === 0 ? (
                        <div className="px-5 py-8 text-center">
                            <Clock className="mx-auto mb-2 size-6 opacity-40" />
                            <p className="text-sm font-black">Fila limpa no momento</p>
                            <p className="mt-1 text-xs opacity-70">Nenhum job aguardando processamento pelo worker</p>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="border-b-2 border-black/15 bg-[#faf7f0] font-mono text-[11px] uppercase dark:border-white/15 dark:bg-neutral-900">
                                    <tr>
                                        <th className="px-4 py-2.5">Job</th>
                                        <th className="px-4 py-2.5">Fila</th>
                                        <th className="px-4 py-2.5">Tentativas</th>
                                        <th className="px-4 py-2.5">Status</th>
                                        <th className="px-4 py-2.5">Disponível em</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-black/15 dark:divide-white/15">
                                    {pendingJobs.map((job) => (
                                        <tr key={job.id}>
                                            <td className="px-4 py-2.5 font-mono font-bold">{job.job_name}</td>
                                            <td className="px-4 py-2.5 font-mono">{job.queue}</td>
                                            <td className="px-4 py-2.5 font-mono">{job.attempts}</td>
                                            <td className="px-4 py-2.5">
                                                <span
                                                    className={`inline-block rounded-xs border border-black px-1.5 py-0.5 font-mono text-[10px] font-black text-neutral-950 uppercase ${
                                                        job.is_reserved ? 'bg-amber-300' : 'bg-sky-200'
                                                    }`}
                                                >
                                                    {job.is_reserved ? 'Executando' : 'Aguardando'}
                                                </span>
                                            </td>
                                            <td className="px-4 py-2.5 font-mono opacity-75">{formatDateTime(job.available_at)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>

                <section className="nb-card overflow-hidden p-0">
                    <div className="border-b-2 border-black bg-[#fbf8f2] px-5 py-3 dark:border-neutral-700 dark:bg-neutral-900">
                        <span className="font-mono text-xs font-black tracking-widest uppercase">HISTÓRICO DE FALHAS ({failedJobs.meta.total})</span>
                    </div>

                    <form
                        onSubmit={handleSearchSubmit}
                        className="grid gap-3 border-b-2 border-black/15 p-5 md:grid-cols-[1fr_200px_auto] dark:border-white/15"
                    >
                        <div className="relative">
                            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 opacity-55" />
                            <input
                                type="search"
                                value={searchInput}
                                onChange={(event) => setSearchInput(event.target.value)}
                                placeholder="Buscar por UUID, classe do job ou exceção..."
                                className="nb-input w-full pl-9 text-sm"
                            />
                        </div>

                        <select
                            aria-label="Filtrar por fila"
                            value={filters.queue}
                            onChange={(event) => applyFilters({ queue: event.target.value, page: 1 })}
                            className="nb-input text-sm"
                        >
                            <option value="all">Todas as filas</option>
                            {queues.map((queueName) => (
                                <option key={queueName} value={queueName}>
                                    {queueName}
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

                    {failedJobs.data.length === 0 ? (
                        <div className="px-5 py-12 text-center">
                            <CheckCircle2 className="mx-auto mb-2 size-7 text-emerald-600 opacity-80" />
                            <p className="text-sm font-black">Nenhum job falho registrado</p>
                            <p className="mt-1 text-xs opacity-70">
                                {hasActiveFilters
                                    ? 'Nenhuma falha corresponde aos filtros informados'
                                    : 'Todos os envios e processamentos em fila estão saudáveis'}
                            </p>
                        </div>
                    ) : (
                        <ul className="divide-y-2 divide-black/15 dark:divide-white/15">
                            {failedJobs.data.map((job) => (
                                <li key={job.uuid} className="space-y-3 p-5">
                                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                                        <div className="min-w-0 flex-1 space-y-1">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <AlertTriangle className="size-4 shrink-0 text-rose-600" />
                                                <span className="font-mono text-xs font-black break-all">{job.job_name}</span>
                                                <span className="rounded-xs border border-black bg-[#faf7f0] px-1.5 py-0.5 font-mono text-[10px] font-bold text-neutral-950">
                                                    {job.queue}
                                                </span>
                                            </div>
                                            <p className="font-mono text-[11px] opacity-65">
                                                UUID: {job.uuid} • Falhou em {formatDateTime(job.failed_at)}
                                            </p>
                                            <p className="rounded-xs border border-black/25 bg-rose-50 px-3 py-2 font-mono text-xs text-rose-950 dark:bg-rose-950/30 dark:text-rose-200">
                                                {job.exception_summary}
                                            </p>
                                        </div>

                                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                                            <button
                                                type="button"
                                                disabled={busyAction}
                                                onClick={() => handleRetry(job.uuid)}
                                                className="nb-btn nb-btn-primary px-3 py-1.5 text-xs"
                                            >
                                                <RotateCcw className="size-3.5" />
                                                Reprocessar
                                            </button>
                                            <button
                                                type="button"
                                                disabled={busyAction}
                                                onClick={() => handleDestroy(job.uuid)}
                                                className="nb-btn nb-btn-secondary px-3 py-1.5 text-xs"
                                            >
                                                <Trash2 className="size-3.5" />
                                                Descartar
                                            </button>
                                        </div>
                                    </div>

                                    <details className="rounded-xs border border-black/25 bg-[#faf7f0] p-3 text-xs dark:border-white/15 dark:bg-neutral-900">
                                        <summary className="cursor-pointer font-mono text-[11px] font-black uppercase">
                                            Ver stack trace completo
                                        </summary>
                                        <pre className="mt-2 max-h-64 overflow-auto font-mono text-[11px] leading-relaxed whitespace-pre-wrap opacity-85">
                                            {job.exception_trace}
                                        </pre>
                                    </details>
                                </li>
                            ))}
                        </ul>
                    )}

                    <PaginationBar meta={failedJobs.meta} onPageChange={(page) => applyFilters({ page })} embedded />
                </section>
            </div>
        </AppLayout>
    );
}
