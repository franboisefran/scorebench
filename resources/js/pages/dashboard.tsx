import { ChallengeStatusBadge } from '@/components/scorebench/status-badge';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem, type SharedData } from '@/types';
import { type ChallengeStatus, type UserRole } from '@/types/scorebench';
import { Head, Link, usePage } from '@inertiajs/react';
import { ArrowRight, ClipboardCheck, Clock, FileText, Plus, Trophy } from 'lucide-react';

interface DashboardChallengeItem {
    id: number;
    title: string;
    slug: string;
    status: ChallengeStatus;
    status_label: string;
    submissions_count: number;
    evaluators_count?: number;
    has_submitted?: boolean;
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
}

interface DashboardProps {
    role: UserRole;
    stats: Record<string, number>;
    recentChallenges: DashboardChallengeItem[];
    pendingAssignments: DashboardPendingAssignment[];
    mySubmissions: DashboardSubmissionItem[];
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
    mySubmissions,
}: DashboardProps) {
    const { auth } = usePage<SharedData>().props;
    const roleLabel = auth.user?.role_label ?? role;

    const metricCards =
        role === 'admin'
            ? [
                  { label: 'Total de desafios', value: stats.total_challenges ?? 0, accent: 'bg-amber-300', hint: 'cadastrados' },
                  { label: 'Abertos', value: stats.open_challenges ?? 0, accent: 'bg-lime-300', hint: 'recebendo entregas' },
                  { label: 'Em avaliação', value: stats.evaluating_challenges ?? 0, accent: 'bg-sky-300', hint: 'com banca ativa' },
                  { label: 'Avaliações pendentes', value: stats.pending_evaluations ?? 0, accent: 'bg-orange-300', hint: 'aguardando nota' },
              ]
            : role === 'evaluator'
              ? [
                    { label: 'Avaliações pendentes', value: stats.pending_evaluations ?? 0, accent: 'bg-orange-300', hint: 'na sua fila' },
                    {
                        label: 'Avaliações concluídas',
                        value: stats.completed_evaluations ?? 0,
                        accent: 'bg-emerald-300',
                        hint: 'finalizadas',
                    },
                    { label: 'Desafios vinculados', value: stats.linked_challenges ?? 0, accent: 'bg-sky-300', hint: 'em que você avalia' },
                ]
              : [
                    { label: 'Desafios abertos', value: stats.open_challenges ?? 0, accent: 'bg-lime-300', hint: 'para participar' },
                    { label: 'Minhas submissões', value: stats.my_submissions ?? 0, accent: 'bg-amber-300', hint: 'enviadas por você' },
                    { label: 'Rankings encerrados', value: stats.closed_challenges ?? 0, accent: 'bg-violet-300', hint: 'com resultado final' },
                ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Dashboard" />

            <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-4 md:p-6">
                {/* Cabeçalho */}
                <div className="nb-card overflow-hidden p-0">
                    <div className="flex items-center justify-between border-b-2 border-black bg-[#fbf8f2] px-5 py-2 dark:border-neutral-700 dark:bg-neutral-900">
                        <span className="font-mono text-[11px] font-black tracking-widest uppercase opacity-75">
                            SCOREBENCH // PAINEL • {roleLabel}
                        </span>
                        <span className="font-mono text-[11px] font-bold opacity-60">v1.0</span>
                    </div>

                    <div className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                        <div className="flex flex-col gap-1.5">
                            <h1 className="text-2xl font-black tracking-tight sm:text-3xl">
                                Olá, {auth.user?.name ?? 'usuário'}
                            </h1>
                            <p className="text-sm opacity-80">
                                {role === 'admin'
                                    ? 'Gerencie desafios, distribua avaliadores e acompanhe o progresso das avaliações'
                                    : role === 'evaluator'
                                      ? 'Acesse sua fila de avaliações pendentes e acompanhe os desafios da sua banca'
                                      : 'Explore desafios abertos, acompanhe suas entregas e consulte os rankings encerrados'}
                            </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            {role === 'admin' && (
                                <Link href="/challenges/create" className="nb-btn nb-btn-primary">
                                    <Plus className="size-4" />
                                    Novo desafio
                                </Link>
                            )}
                            {(role === 'admin' || role === 'evaluator') && (
                                <Link href="/evaluations" className="nb-btn nb-btn-info">
                                    <ClipboardCheck className="size-4" />
                                    Avaliações
                                </Link>
                            )}
                            <Link href="/challenges" className="nb-btn nb-btn-secondary">
                                <Trophy className="size-4" />
                                Desafios
                            </Link>
                        </div>
                    </div>
                </div>

                {/* Métricas */}
                <div className={`grid gap-4 sm:grid-cols-2 ${metricCards.length === 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3'}`}>
                    {metricCards.map((card) => (
                        <div key={card.label} className="nb-card overflow-hidden p-0">
                            <div className={`border-b-2 border-black px-4 py-2 text-neutral-950 ${card.accent}`}>
                                <p className="text-[11px] font-black tracking-wider uppercase">{card.label}</p>
                            </div>
                            <div className="flex items-baseline justify-between gap-2 px-4 py-4">
                                <p className="font-mono text-4xl font-black tracking-tight">{card.value}</p>
                                <span className="text-xs font-semibold opacity-65">{card.hint}</span>
                            </div>
                        </div>
                    ))}
                </div>

                <div className="grid gap-6 lg:grid-cols-12">
                    {/* Coluna principal: Desafios recentes */}
                    <section className="nb-card flex flex-col gap-4 p-5 lg:col-span-7">
                        <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2">
                                <Trophy className="size-4" />
                                <h2 className="text-base font-black uppercase">
                                    {role === 'evaluator' ? 'Seus desafios' : 'Desafios recentes'}
                                </h2>
                            </div>
                            <Link href="/challenges" className="text-xs font-extrabold uppercase underline">
                                Ver todos
                            </Link>
                        </div>

                        {recentChallenges.length === 0 ? (
                            <div className="flex flex-col items-center justify-center gap-3 rounded-md border-2 border-dashed border-black/35 bg-[#fbf8f2] px-6 py-10 text-center dark:border-neutral-600 dark:bg-neutral-900/50">
                                <div className="flex size-11 items-center justify-center rounded-md border-2 border-black bg-amber-200 text-neutral-950 shadow-[2px_2px_0_0_#000]">
                                    <Trophy className="size-5" />
                                </div>
                                <div className="space-y-1">
                                    <p className="text-sm font-extrabold">Nenhum desafio por aqui ainda</p>
                                    <p className="text-xs opacity-70">
                                        {role === 'admin'
                                            ? 'Crie o primeiro desafio com critérios e fórmula para abrir a banca'
                                            : 'Assim que um desafio estiver disponível, ele aparecerá nesta lista'}
                                    </p>
                                </div>
                                {role === 'admin' && (
                                    <Link href="/challenges/create" className="nb-btn nb-btn-primary mt-1 text-xs">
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
                                                <ChallengeStatusBadge
                                                    status={challenge.status}
                                                    label={challenge.status_label}
                                                />
                                                {role === 'candidate' && challenge.has_submitted && (
                                                    <span className="nb-badge bg-emerald-300">Enviada</span>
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
                                    <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-md border-2 border-dashed border-black/35 bg-[#fbf8f2] px-6 py-10 text-center dark:border-neutral-600 dark:bg-neutral-900/50">
                                        <div className="flex size-11 items-center justify-center rounded-md border-2 border-black bg-lime-200 text-neutral-950 shadow-[2px_2px_0_0_#000]">
                                            <FileText className="size-5" />
                                        </div>
                                        <div className="space-y-1">
                                            <p className="text-sm font-extrabold">Nenhuma submissão enviada</p>
                                            <p className="text-xs opacity-70">
                                                Escolha um desafio aberto para enviar seu projeto
                                            </p>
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
                                                <p className="font-bold">{submission.title}</p>
                                                <p className="text-xs opacity-75">
                                                    Enviada em {formatDateTime(submission.submitted_at)}
                                                </p>
                                                <div className="flex flex-wrap items-center gap-2 pt-1">
                                                    <Link
                                                        href={`/submissions/${submission.id}`}
                                                        className="nb-btn nb-btn-secondary py-1 text-xs"
                                                    >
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
                                    <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-md border-2 border-dashed border-black/35 bg-[#fbf8f2] px-6 py-10 text-center dark:border-neutral-600 dark:bg-neutral-900/50">
                                        <div className="flex size-11 items-center justify-center rounded-md border-2 border-black bg-sky-200 text-neutral-950 shadow-[2px_2px_0_0_#000]">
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
                                                    <p className="mt-0.5 truncate font-black">
                                                        {assignment.submission_title}
                                                    </p>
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