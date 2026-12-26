import { MetricCard, type MetricTone } from '@/components/scorebench/metric-card';
import { PendingInvitationsPanel } from '@/components/scorebench/pending-invitations-panel';
import { AppealStatusBadge, ChallengeStatusBadge, HomologationStatusBadge } from '@/components/scorebench/status-badge';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem, type SharedData } from '@/types';
import {
    type ChallengeStatus,
    type EvaluatorPendingInvitation,
    type HomologationAppealStatus,
    type HomologationStatus,
    type UserRole,
} from '@/types/scorebench';
import { Head, Link, usePage } from '@inertiajs/react';
import { ArrowRight, ClipboardCheck, Clock, FileText, Gavel, Plus, Trophy } from 'lucide-react';

interface DashboardChallengeItem {
    id: number;
    title: string;
    slug: string;
    status: ChallengeStatus;
    status_label: string;
    submissions_count: number;
    evaluators_count?: number;
    has_submitted?: boolean;
    my_submission_id?: number | null;
    my_homologation_status?: HomologationStatus | null;
    my_homologation_status_label?: string | null;
    my_appeal_status?: HomologationAppealStatus | null;
    my_appeal_status_label?: string | null;
    can_submit_appeal?: boolean;
}

interface DashboardPendingAssignment {
    id: number;
    challenge_title: string;
    challenge_slug: string;
    submission_title: string;
    candidate_name: string;
    evaluator_name: string;
}

interface DashboardSubmissionItem {
    id: number;
    title: string;
    submitted_at: string;
    challenge_title: string;
    challenge_slug: string;
    challenge_status: ChallengeStatus;
    challenge_status_label: string;
    homologation_status?: HomologationStatus;
    homologation_status_label?: string;
    homologation_notes?: string | null;
    appeal_status?: HomologationAppealStatus;
    appeal_status_label?: string;
    allow_resubmission?: boolean;
    appeal_deadline?: string | null;
    can_submit_appeal?: boolean;
    is_definitively_rejected?: boolean;
}

interface DashboardActionableAppeal {
    submission_id: number;
    submission_title: string;
    challenge_title: string;
    challenge_slug: string;
    homologation_notes: string | null;
    allow_resubmission: boolean;
    appeal_deadline: string | null;
}

interface DashboardProps {
    role: UserRole;
    stats: Record<string, number>;
    recentChallenges: DashboardChallengeItem[];
    pendingAssignments: DashboardPendingAssignment[];
    pendingInvitations?: EvaluatorPendingInvitation[];
    mySubmissions: DashboardSubmissionItem[];
    actionableAppeals?: DashboardActionableAppeal[];
}

const breadcrumbs: BreadcrumbItem[] = [
    {
        title: 'Dashboard',
        href: '/dashboard',
    },
];

function formatDateTime(iso: string): string {
    return new Intl.DateTimeFormat('pt-BR', {
        dateStyle: 'short',
        timeStyle: 'short',
    }).format(new Date(iso));
}

export default function Dashboard({
    role,
    stats,
    recentChallenges,
    pendingAssignments,
    pendingInvitations = [],
    mySubmissions,
    actionableAppeals = [],
}: DashboardProps) {
    const { auth } = usePage<SharedData>().props;
    const roleLabel = auth.user?.role_label ?? role;

    const firstName = auth.user?.name?.trim().split(/\s+/)[0] ?? '';
    const isRoleAsName = firstName.toLowerCase() === roleLabel.toLowerCase();
    const greeting = firstName && !isRoleAsName ? `Boas-vindas, ${firstName}` : 'Boas-vindas ao ScoreBench';

    const metricCards: Array<{ label: string; value: number; tone: MetricTone; hint: string }> =
        role === 'admin'
            ? [
                  { label: 'Total de desafios', value: stats.total_challenges ?? 0, tone: 'neutral', hint: 'cadastrados' },
                  {
                      label: 'Abertos',
                      value: stats.open_challenges ?? 0,
                      tone: (stats.open_challenges ?? 0) > 0 ? 'success' : 'neutral',
                      hint: 'recebendo entregas',
                  },
                  {
                      label: 'Em avaliação',
                      value: stats.evaluating_challenges ?? 0,
                      tone: (stats.evaluating_challenges ?? 0) > 0 ? 'warning' : 'neutral',
                      hint: 'com banca ativa',
                  },
                  {
                      label: 'Avaliações pendentes',
                      value: stats.pending_evaluations ?? 0,
                      tone: (stats.pending_evaluations ?? 0) > 0 ? 'pending' : 'neutral',
                      hint: 'aguardando nota',
                  },
              ]
            : role === 'evaluator'
              ? [
                    {
                        label: 'Convites pendentes',
                        value: stats.pending_invitations ?? 0,
                        tone: (stats.pending_invitations ?? 0) > 0 ? 'pending' : 'neutral',
                        hint: 'aguardando resposta',
                    },
                    {
                        label: 'Avaliações pendentes',
                        value: stats.pending_evaluations ?? 0,
                        tone: (stats.pending_evaluations ?? 0) > 0 ? 'pending' : 'neutral',
                        hint: 'na sua fila',
                    },
                    {
                        label: 'Avaliações concluídas',
                        value: stats.completed_evaluations ?? 0,
                        tone: (stats.completed_evaluations ?? 0) > 0 ? 'success' : 'neutral',
                        hint: 'finalizadas',
                    },
                    { label: 'Desafios na banca', value: stats.linked_challenges ?? 0, tone: 'info', hint: 'confirmados' },
                ]
              : [
                    {
                        label: 'Desafios abertos',
                        value: stats.open_challenges ?? 0,
                        tone: (stats.open_challenges ?? 0) > 0 ? 'success' : 'neutral',
                        hint: 'para participar',
                    },
                    { label: 'Minhas submissões', value: stats.my_submissions ?? 0, tone: 'info', hint: 'enviadas por você' },
                    { label: 'Rankings encerrados', value: stats.closed_challenges ?? 0, tone: 'neutral', hint: 'com resultado final' },
                ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Dashboard" />

            <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-4 md:p-6">
                {/* Cabeçalho */}
                <div className="nb-card overflow-hidden p-0">
                    <div className="nb-topbar">
                        <span className="font-mono text-[11px] font-black tracking-widest uppercase opacity-75">
                            SCOREBENCH // PAINEL • {roleLabel}
                        </span>
                        <span className="font-mono text-[11px] font-bold opacity-60">v1.0</span>
                    </div>

                    <div className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                        <div className="flex min-w-0 flex-1 items-center gap-4">
                            <img src="/images/scorebench-trophy.svg" alt="ScoreBench" className="size-12 shrink-0 sm:size-14" />
                            <div className="min-w-0 flex-1 space-y-1">
                                <h1 className="text-2xl font-black tracking-tight sm:text-3xl">{greeting}</h1>
                                <p className="text-sm opacity-80">
                                    {role === 'admin'
                                        ? 'Gerencie desafios, forme bancas e acompanhe o progresso das avaliações'
                                        : role === 'evaluator'
                                          ? 'Responda a convites de banca, acompanhe seus desafios e acesse sua fila de avaliações'
                                          : 'Explore desafios abertos, acompanhe suas entregas e consulte os rankings encerrados'}
                                </p>
                            </div>
                        </div>

                        {role !== 'admin' && (
                            <div className="flex shrink-0 items-center gap-2">
                                {role === 'evaluator' && (
                                    <Link href="/evaluations" className="nb-btn nb-btn-primary whitespace-nowrap">
                                        <ClipboardCheck className="size-4" />
                                        Fila de avaliações
                                    </Link>
                                )}
                                {role === 'candidate' && (
                                    <Link href="/challenges" className="nb-btn nb-btn-primary whitespace-nowrap">
                                        <Trophy className="size-4" />
                                        Explorar desafios
                                    </Link>
                                )}
                            </div>
                        )}
                    </div>
                </div>

                {/* Métricas */}
                <div className={`grid gap-4 sm:grid-cols-2 ${metricCards.length === 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3'}`}>
                    {metricCards.map((card) => (
                        <MetricCard key={card.label} label={card.label} value={card.value} hint={card.hint} tone={card.tone} />
                    ))}
                </div>

                {/* Convites pendentes do avaliador */}
                <PendingInvitationsPanel invitations={pendingInvitations} />

                {/* Alerta de submissões indeferidas com janela de recurso aberta */}
                {role === 'candidate' && actionableAppeals.length > 0 && (
                    <section className="nb-card flex flex-col gap-3 bg-rose-100 p-5 text-neutral-950">
                        <div className="flex items-center gap-2">
                            <Gavel className="size-4 shrink-0" />
                            <h2 className="text-sm font-black uppercase">
                                {actionableAppeals.length === 1
                                    ? 'Você possui uma submissão indeferida com prazo de recurso aberto'
                                    : `Você possui ${actionableAppeals.length} submissões indeferidas com prazo de recurso aberto`}
                            </h2>
                        </div>

                        <div className="flex flex-col gap-2.5">
                            {actionableAppeals.map((appeal) => (
                                <div
                                    key={appeal.submission_id}
                                    className="flex flex-wrap items-center justify-between gap-3 rounded-md border-2 border-black bg-white p-3.5 text-neutral-950"
                                >
                                    <div className="min-w-0 flex-1 space-y-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="truncate text-xs font-extrabold uppercase opacity-70">{appeal.challenge_title}</span>
                                            <span className="nb-badge bg-amber-200">
                                                {appeal.allow_resubmission ? 'Ajuste liberado' : 'Recurso disponível'}
                                            </span>
                                        </div>
                                        <p className="font-black">{appeal.submission_title}</p>
                                        {appeal.homologation_notes && (
                                            <p className="text-xs font-semibold opacity-85">
                                                <strong>Motivo:</strong> {appeal.homologation_notes}
                                            </p>
                                        )}
                                        {appeal.appeal_deadline && (
                                            <p className="inline-flex items-center gap-1 font-mono text-[11px] font-bold opacity-75">
                                                <Clock className="size-3" />
                                                Prazo limite: {formatDateTime(appeal.appeal_deadline)}
                                            </p>
                                        )}
                                    </div>

                                    <Link href={`/submissions/${appeal.submission_id}#recurso`} className="nb-btn nb-btn-primary shrink-0 text-xs">
                                        <Gavel className="size-3.5" />
                                        Interpor recurso
                                    </Link>
                                </div>
                            ))}
                        </div>
                    </section>
                )}

                <div className="grid gap-6 lg:grid-cols-12">
                    {/* Coluna principal: Desafios recentes */}
                    <section className="nb-card flex flex-col gap-4 p-5 lg:col-span-7">
                        <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2">
                                <Trophy className="size-4" />
                                <h2 className="text-base font-black uppercase">{role === 'evaluator' ? 'Seus desafios' : 'Desafios recentes'}</h2>
                            </div>
                            <Link href="/challenges" className="text-xs font-extrabold uppercase underline">
                                Ver todos
                            </Link>
                        </div>

                        {recentChallenges.length === 0 ? (
                            <div className="flex flex-col items-center justify-center gap-3 rounded-md border-2 border-dashed border-black/35 bg-[#faf7f0] px-6 py-10 text-center dark:border-neutral-600 dark:bg-neutral-900/50">
                                <div className="flex size-11 items-center justify-center rounded-md border-2 border-black bg-[#faf7f0] text-neutral-950 shadow-[2px_2px_0_0_#000]">
                                    <Trophy className="size-5" />
                                </div>
                                <div className="space-y-1">
                                    <p className="text-sm font-extrabold">Nenhum desafio por aqui ainda</p>
                                    <p className="text-xs opacity-70">
                                        {role === 'admin'
                                            ? 'Crie o primeiro desafio com critérios e fórmula para formar a banca'
                                            : 'Assim que um desafio estiver disponível, ele aparecerá nesta lista'}
                                    </p>
                                </div>
                                {role === 'admin' && (
                                    <Link href="/challenges/create" className="nb-btn nb-btn-info mt-1 text-xs">
                                        <Plus className="size-3.5" />
                                        Criar primeiro desafio
                                    </Link>
                                )}
                            </div>
                        ) : (
                            <div className="flex flex-col gap-3">
                                {recentChallenges.map((challenge) => (
                                    <Link
                                        key={challenge.id}
                                        href={`/challenges/${challenge.slug}`}
                                        className="nb-card-muted flex items-center justify-between gap-3 p-3.5 transition-transform hover:-translate-x-0.5 hover:-translate-y-0.5"
                                    >
                                        <div className="min-w-0">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <ChallengeStatusBadge status={challenge.status} label={challenge.status_label} />
                                                {role === 'candidate' &&
                                                    challenge.has_submitted &&
                                                    (challenge.my_homologation_status ? (
                                                        <HomologationStatusBadge
                                                            status={challenge.my_homologation_status}
                                                            label={challenge.my_homologation_status_label ?? challenge.my_homologation_status}
                                                        />
                                                    ) : (
                                                        <span className="nb-badge bg-emerald-200">Enviada</span>
                                                    ))}
                                                {role === 'candidate' && challenge.my_appeal_status && challenge.my_appeal_status !== 'none' && (
                                                    <AppealStatusBadge
                                                        status={challenge.my_appeal_status}
                                                        label={challenge.my_appeal_status_label ?? challenge.my_appeal_status}
                                                    />
                                                )}
                                            </div>
                                            <p className="mt-1.5 truncate font-black">{challenge.title}</p>
                                            <p className="mt-0.5 text-xs font-semibold opacity-75">
                                                {challenge.submissions_count} submissão(ões)
                                                {typeof challenge.evaluators_count === 'number'
                                                    ? ` • ${challenge.evaluators_count} avaliador(es)`
                                                    : ''}
                                            </p>
                                        </div>

                                        <ArrowRight className="size-4 shrink-0" />
                                    </Link>
                                ))}
                            </div>
                        )}
                    </section>

                    {/* Coluna lateral: Avaliações pendentes (Admin/Avaliador) ou Minhas submissões (Candidato) */}
                    <section className="nb-card flex flex-col gap-4 p-5 lg:col-span-5">
                        {role === 'candidate' ? (
                            <>
                                <div className="flex items-center gap-2">
                                    <FileText className="size-4" />
                                    <h2 className="text-base font-black uppercase">Minhas submissões</h2>
                                </div>

                                {mySubmissions.length === 0 ? (
                                    <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-md border-2 border-dashed border-black/35 bg-[#faf7f0] px-6 py-10 text-center dark:border-neutral-600 dark:bg-neutral-900/50">
                                        <div className="flex size-11 items-center justify-center rounded-md border-2 border-black bg-[#faf7f0] text-neutral-950 shadow-[2px_2px_0_0_#000]">
                                            <FileText className="size-5" />
                                        </div>
                                        <div className="space-y-1">
                                            <p className="text-sm font-extrabold">Nenhuma submissão enviada</p>
                                            <p className="text-xs opacity-70">Escolha um desafio aberto para enviar seu projeto</p>
                                        </div>
                                        <Link href="/challenges" className="nb-btn nb-btn-secondary mt-1 text-xs">
                                            Explorar desafios
                                        </Link>
                                    </div>
                                ) : (
                                    <div className="flex flex-col gap-3">
                                        {mySubmissions.map((submission) => (
                                            <div key={submission.id} className="nb-card-muted flex flex-col gap-2 p-3.5">
                                                <div className="flex items-center justify-between gap-2">
                                                    <span className="truncate text-xs font-extrabold uppercase opacity-75">
                                                        {submission.challenge_title}
                                                    </span>
                                                    <ChallengeStatusBadge
                                                        status={submission.challenge_status}
                                                        label={submission.challenge_status_label}
                                                    />
                                                </div>

                                                <div className="flex flex-wrap items-center gap-1.5">
                                                    {submission.homologation_status && (
                                                        <HomologationStatusBadge
                                                            status={submission.homologation_status}
                                                            label={submission.homologation_status_label ?? submission.homologation_status}
                                                        />
                                                    )}
                                                    {submission.appeal_status && submission.appeal_status !== 'none' && (
                                                        <AppealStatusBadge
                                                            status={submission.appeal_status}
                                                            label={submission.appeal_status_label ?? submission.appeal_status}
                                                        />
                                                    )}
                                                    {submission.homologation_status === 'rejected' &&
                                                        submission.appeal_status === 'none' &&
                                                        submission.is_definitively_rejected && (
                                                            <span className="nb-badge bg-zinc-200 text-neutral-950">Definitivo</span>
                                                        )}
                                                </div>

                                                <p className="font-bold">{submission.title}</p>
                                                <p className="text-xs opacity-75">Enviada em {formatDateTime(submission.submitted_at)}</p>

                                                {submission.homologation_status === 'rejected' && submission.homologation_notes && (
                                                    <p className="rounded-xs border border-black/20 bg-rose-100 px-2.5 py-1.5 text-xs font-semibold text-neutral-950">
                                                        <strong>Motivo:</strong> {submission.homologation_notes}
                                                    </p>
                                                )}

                                                {submission.can_submit_appeal && submission.appeal_deadline && (
                                                    <p className="inline-flex items-center gap-1 font-mono text-[11px] font-bold opacity-80">
                                                        <Clock className="size-3 shrink-0" />
                                                        Recurso até {formatDateTime(submission.appeal_deadline)}
                                                    </p>
                                                )}

                                                <div className="flex flex-wrap items-center gap-2 pt-1">
                                                    {submission.can_submit_appeal && (
                                                        <Link
                                                            href={`/submissions/${submission.id}#recurso`}
                                                            className="nb-btn nb-btn-primary py-1 text-xs"
                                                        >
                                                            <Gavel className="size-3.5" />
                                                            Interpor recurso
                                                        </Link>
                                                    )}
                                                    <Link href={`/submissions/${submission.id}`} className="nb-btn nb-btn-secondary py-1 text-xs">
                                                        Detalhes
                                                    </Link>
                                                    {submission.challenge_status === 'closed' && (
                                                        <Link
                                                            href={`/challenges/${submission.challenge_slug}/ranking`}
                                                            className="nb-btn nb-btn-primary py-1 text-xs"
                                                        >
                                                            Ver ranking
                                                        </Link>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </>
                        ) : (
                            <>
                                <div className="flex items-center justify-between gap-3">
                                    <div className="flex items-center gap-2">
                                        <Clock className="size-4" />
                                        <h2 className="text-base font-black uppercase">Avaliações pendentes</h2>
                                    </div>
                                    <Link href="/evaluations" className="text-xs font-extrabold uppercase underline">
                                        Ver fila
                                    </Link>
                                </div>

                                {pendingAssignments.length === 0 ? (
                                    <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-md border-2 border-dashed border-black/35 bg-[#faf7f0] px-6 py-10 text-center dark:border-neutral-600 dark:bg-neutral-900/50">
                                        <div className="flex size-11 items-center justify-center rounded-md border-2 border-black bg-[#faf7f0] text-neutral-950 shadow-[2px_2px_0_0_#000]">
                                            <Clock className="size-5" />
                                        </div>
                                        <div className="space-y-1">
                                            <p className="text-sm font-extrabold">Fila zerada por enquanto</p>
                                            <p className="text-xs opacity-70">
                                                {role === 'admin'
                                                    ? 'As atribuições aparecerão aqui assim que os avaliadores forem alocados'
                                                    : 'Nenhuma submissão aguardando sua avaliação no momento'}
                                            </p>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="flex flex-col gap-3">
                                        {pendingAssignments.map((assignment) => (
                                            <Link
                                                key={assignment.id}
                                                href={`/evaluations/${assignment.id}`}
                                                className="nb-card-muted flex items-center justify-between gap-3 p-3.5 transition-transform hover:-translate-x-0.5 hover:-translate-y-0.5"
                                            >
                                                <div className="min-w-0">
                                                    <p className="truncate text-xs font-extrabold uppercase opacity-70">
                                                        {assignment.challenge_title}
                                                    </p>
                                                    <p className="mt-0.5 truncate font-black">{assignment.submission_title}</p>
                                                    <p className="mt-0.5 truncate text-xs font-semibold opacity-75">
                                                        Candidato: {assignment.candidate_name}
                                                        {role === 'admin' ? ` • Avaliador: ${assignment.evaluator_name}` : ''}
                                                    </p>
                                                </div>

                                                <ArrowRight className="size-4 shrink-0" />
                                            </Link>
                                        ))}
                                    </div>
                                )}
                            </>
                        )}
                    </section>
                </div>
            </div>
        </AppLayout>
    );
}
