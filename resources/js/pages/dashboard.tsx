import { ChallengeStatusBadge, RoleBadge } from '@/components/scorebench/status-badge';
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
                  { label: 'Total de desafios', value: stats.total_challenges ?? 0, accent: 'bg-yellow-300' },
                  { label: 'Abertos', value: stats.open_challenges ?? 0, accent: 'bg-lime-300' },
                  { label: 'Em avaliação', value: stats.evaluating_challenges ?? 0, accent: 'bg-sky-300' },
                  { label: 'Avaliações pendentes', value: stats.pending_evaluations ?? 0, accent: 'bg-orange-300' },
              ]
            : role === 'evaluator'
              ? [
                    { label: 'Avaliações pendentes', value: stats.pending_evaluations ?? 0, accent: 'bg-orange-300' },
                    {
                        label: 'Avaliações concluídas',
                        value: stats.completed_evaluations ?? 0,
                        accent: 'bg-emerald-300',
                    },
                    { label: 'Desafios vinculados', value: stats.linked_challenges ?? 0, accent: 'bg-sky-300' },
                ]
              : [
                    { label: 'Desafios abertos', value: stats.open_challenges ?? 0, accent: 'bg-lime-300' },
                    { label: 'Minhas submissões', value: stats.my_submissions ?? 0, accent: 'bg-yellow-300' },
                    { label: 'Rankings encerrados', value: stats.closed_challenges ?? 0, accent: 'bg-violet-300' },
                ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Dashboard" />

            <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-4 md:p-6">
                {/* Cabeçalho */}
                <div className="nb-card flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                    <div className="flex flex-col gap-2">
                        <div className="flex items-center gap-2">
                            <RoleBadge role={role} label={roleLabel} />
                            <span className="text-xs font-extrabold tracking-widest uppercase opacity-70">
                                ScoreBench
                            </span>
                        </div>
                        <h1 className="text-2xl font-black tracking-tight sm:text-3xl">
                            Olá, {auth.user?.name ?? 'usuário'}
                        </h1>
                        <p className="text-sm opacity-80">
                            {role === 'admin'
                                ? 'Gerencie desafios, distribua avaliadores e acompanhe o progresso das avaliações.'
                                : role === 'evaluator'
                                  ? 'Acesse sua fila de avaliações pendentes e acompanhe os desafios da sua banca.'
                                  : 'Explore desafios abertos, acompanhe suas entregas e consulte os rankings encerrados.'}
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

                {/* Métricas */}
                <div className={`grid gap-4 sm:grid-cols-2 ${metricCards.length === 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3'}`}>
                    {metricCards.map((card) => (
                        <div key={card.label} className="nb-card flex flex-col justify-between gap-3 p-4">
                            <div className="flex items-center justify-between gap-2">
                                <p className="text-xs font-extrabold uppercase opacity-75">{card.label}</p>
                                <span className={`size-3 rounded-xs border-2 border-black ${card.accent}`} />
                            </div>
                            <p className="font-mono text-3xl font-black">{card.value}</p>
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
                            <div className="nb-card-muted p-6 text-center text-sm opacity-75">
                                Nenhum desafio disponível no momento.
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
                                    <div className="nb-card-muted p-6 text-center text-sm opacity-75">
                                        Você ainda não enviou nenhuma submissão.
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
                                    <div className="nb-card-muted p-6 text-center text-sm opacity-75">
                                        Nenhuma avaliação pendente no momento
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
                                                    <p className="mt-0.5 truncate font-bold">
                                                        {assignment.submission_title}
                                                    </p>
                                                    <p className="mt-0.5 text-xs opacity-75">
                                                        Candidato: {assignment.candidate_name}
                                                        {role === 'admin'
                                                            ? ` • Avaliador: ${assignment.evaluator_name}`
                                                            : ''}
                                                    </p>
                                                </div>

                                                <span className="nb-badge shrink-0 bg-yellow-300">
                                                    {role === 'evaluator' ? 'Avaliar' : 'Abrir'}
                                                </span>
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