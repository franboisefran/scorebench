import { AssignmentStatusBadge, ChallengeStatusBadge } from '@/components/scorebench/status-badge';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { type AssignmentListItem, type AssignmentStatus } from '@/types/scorebench';
import { Head, Link } from '@inertiajs/react';
import { ArrowRight, CheckCircle2, ClipboardCheck, Clock, EyeOff, User } from 'lucide-react';
import { useState } from 'react';

interface EvaluationsIndexProps {
    assignments: AssignmentListItem[];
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

export default function EvaluationsIndex({ assignments }: EvaluationsIndexProps) {
    const [filter, setFilter] = useState<StatusFilter>('all');

    const pendingCount = assignments.filter((item) => item.status === 'pending').length;
    const completedCount = assignments.filter((item) => item.status === 'completed').length;

    const filteredAssignments = filter === 'all' ? assignments : assignments.filter((item) => item.status === filter);

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Avaliações" />

            <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-4 md:p-6">
                <div className="nb-card overflow-hidden p-0">
                    <div className="nb-topbar">
                        <span className="font-mono text-[11px] font-black tracking-widest uppercase opacity-75">SCOREBENCH // AVALIAÇÕES</span>
                        <span className="font-mono text-[11px] font-bold opacity-60">{assignments.length} atribuição(ões)</span>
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
                                {pendingCount} pendente(s)
                            </span>
                            <span className="nb-badge bg-emerald-200">
                                <CheckCircle2 className="size-3.5" />
                                {completedCount} concluída(s)
                            </span>
                        </div>
                    </div>
                </div>

                {assignments.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2">
                        <button type="button" onClick={() => setFilter('all')} className={`nb-tab ${filter === 'all' ? 'nb-tab-active' : ''}`}>
                            Todas ({assignments.length})
                        </button>
                        <button
                            type="button"
                            onClick={() => setFilter('pending')}
                            className={`nb-tab ${filter === 'pending' ? 'nb-tab-active' : ''}`}
                        >
                            Pendentes ({pendingCount})
                        </button>
                        <button
                            type="button"
                            onClick={() => setFilter('completed')}
                            className={`nb-tab ${filter === 'completed' ? 'nb-tab-active' : ''}`}
                        >
                            Concluídas ({completedCount})
                        </button>
                    </div>
                )}

                {filteredAssignments.length === 0 ? (
                    <div className="flex flex-col items-center justify-center gap-3 rounded-md border-2 border-dashed border-black/35 bg-[#faf7f0] px-6 py-12 text-center dark:border-neutral-600 dark:bg-neutral-900/50">
                        <div className="flex size-12 items-center justify-center rounded-md border-2 border-black bg-[#faf7f0] text-neutral-950 shadow-[2px_2px_0_0_#000]">
                            <ClipboardCheck className="size-6" />
                        </div>
                        <h2 className="text-lg font-black">Nenhuma avaliação encontrada</h2>
                        <p className="max-w-md text-sm opacity-75">
                            {assignments.length === 0
                                ? 'Ainda não há alocações de avaliação registradas para este perfil'
                                : 'Não existem avaliações com o filtro selecionado'}
                        </p>
                    </div>
                ) : (
                    <div className="grid gap-4 md:grid-cols-2">
                        {filteredAssignments.map((assignment) => (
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
                )}
            </div>
        </AppLayout>
    );
}
