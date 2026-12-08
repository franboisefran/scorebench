import { FormulaPill } from '@/components/scorebench/formula-pill';
import { ChallengeStatusBadge } from '@/components/scorebench/status-badge';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import {
    type ChallengeDetail,
    type ChallengePermissions,
    type ChallengeStatus,
    type SubmissionSummary,
} from '@/types/scorebench';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    ExternalLink,
    FileCheck2,
    Send,
    Shuffle,
    Trophy,
    Users,
} from 'lucide-react';
import { type SubmitEvent, useState } from 'react';

interface ChallengeShowProps {
    challenge: ChallengeDetail;
    mySubmission: SubmissionSummary | null;
    permissions: ChallengePermissions;
}

type SubmissionFormData = {
    title: string;
    repository_url: string;
    notes: string;
};

const NEXT_STATUS_ACTIONS: Record<ChallengeStatus, Array<{ status: ChallengeStatus; label: string; style: string }>> = {
    draft: [{ status: 'open', label: 'Abrir para submissões', style: 'nb-btn-primary' }],
    open: [
        { status: 'evaluating', label: 'Iniciar avaliação', style: 'nb-btn-info' },
        { status: 'closed', label: 'Encerrar desafio', style: 'nb-btn-danger' },
    ],
    evaluating: [{ status: 'closed', label: 'Encerrar desafio', style: 'nb-btn-danger' }],
    closed: [],
};

function formatDateTime(iso: string): string {
    return new Intl.DateTimeFormat('pt-BR', {
        dateStyle: 'short',
        timeStyle: 'short',
    }).format(new Date(iso));
}

export default function ChallengesShow({ challenge, mySubmission, permissions }: ChallengeShowProps) {
    const pageErrors = usePage<{ errors: Record<string, string> }>().props.errors ?? {};
    const [transitioning, setTransitioning] = useState(false);
    const [allocating, setAllocating] = useState(false);

    const submissionForm = useForm<SubmissionFormData>({
        title: '',
        repository_url: '',
        notes: '',
    });

    const submissionErrors = submissionForm.errors as Record<string, string | undefined>;

    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Desafios', href: '/challenges' },
        { title: challenge.title, href: `/challenges/${challenge.slug}` },
    ];

    const statusActions = NEXT_STATUS_ACTIONS[challenge.status];
    const canTriggerAllocation =
        permissions.canAllocate && (challenge.status === 'open' || challenge.status === 'evaluating');

    function handleStatusTransition(targetStatus: ChallengeStatus): void {
        router.patch(
            `/challenges/${challenge.slug}/status`,
            { status: targetStatus },
            {
                preserveScroll: true,
                onStart: () => setTransitioning(true),
                onFinish: () => setTransitioning(false),
            },
        );
    }

    function handleAllocate(): void {
        router.post(
            `/challenges/${challenge.slug}/allocate`,
            {},
            {
                preserveScroll: true,
                onStart: () => setAllocating(true),
                onFinish: () => setAllocating(false),
            },
        );
    }

    function handleSubmission(event: SubmitEvent<HTMLFormElement>): void {
        event.preventDefault();
        submissionForm.post(`/challenges/${challenge.slug}/submissions`, {
            preserveScroll: true,
        });
    }

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={challenge.title} />

            <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-4 md:p-6">
                {/* Cabeçalho */}
                <div className="nb-card flex flex-col gap-4 p-5">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                        <div className="flex flex-col gap-2">
                            <div className="flex flex-wrap items-center gap-2.5">
                                <ChallengeStatusBadge status={challenge.status} label={challenge.status_label} />
                                {challenge.creator && (
                                    <span className="text-xs font-bold opacity-70">
                                        Criado por {challenge.creator.name}
                                    </span>
                                )}
                            </div>
                            <h1 className="text-2xl font-black tracking-tight sm:text-3xl">{challenge.title}</h1>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            <Link href="/challenges" className="nb-btn nb-btn-secondary">
                                <ArrowLeft className="size-4" />
                                Voltar
                            </Link>

                            {permissions.canViewRanking && (
                                <Link href={`/challenges/${challenge.slug}/ranking`} className="nb-btn nb-btn-primary">
                                    <Trophy className="size-4" />
                                    Ver ranking
                                </Link>
                            )}
                        </div>
                    </div>

                    {challenge.description && <p className="text-sm leading-relaxed opacity-85">{challenge.description}</p>}

                    <div className="flex flex-wrap items-center gap-3 pt-1">
                        <span className="text-xs font-extrabold uppercase opacity-75">Fórmula:</span>
                        <FormulaPill formula={challenge.formula} />
                    </div>
                </div>

                {/* Métricas */}
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="nb-card-muted p-4">
                        <p className="text-xs font-extrabold uppercase opacity-70">Submissões</p>
                        <p className="mt-1 text-3xl font-black">{challenge.submissions_count}</p>
                    </div>
                    <div className="nb-card-muted p-4">
                        <p className="text-xs font-extrabold uppercase opacity-70">Avaliadores na banca</p>
                        <p className="mt-1 text-3xl font-black">{challenge.evaluators_count}</p>
                    </div>
                    <div className="nb-card-muted p-4">
                        <p className="text-xs font-extrabold uppercase opacity-70">Avaliadores / submissão</p>
                        <p className="mt-1 text-3xl font-black">{challenge.evaluators_per_submission}</p>
                    </div>
                    <div className="nb-card-muted p-4">
                        <p className="text-xs font-extrabold uppercase opacity-70">Alocações criadas</p>
                        <p className="mt-1 text-3xl font-black">{challenge.assignments_count}</p>
                    </div>
                </div>

                {/* Painel Administrativo */}
                {(permissions.canUpdate || canTriggerAllocation) && (
                    <section className="nb-card flex flex-col gap-4 p-5">
                        <h2 className="text-base font-black uppercase">Controles do administrador</h2>

                        <div className="flex flex-wrap items-center gap-3">
                            {canTriggerAllocation && (
                                <button
                                    type="button"
                                    disabled={allocating}
                                    onClick={handleAllocate}
                                    className="nb-btn nb-btn-primary"
                                >
                                    <Shuffle className="size-4" />
                                    {allocating ? 'Alocando...' : 'Alocar avaliadores'}
                                </button>
                            )}

                            {permissions.canUpdate &&
                                statusActions.map((action) => (
                                    <button
                                        key={action.status}
                                        type="button"
                                        disabled={transitioning}
                                        onClick={() => handleStatusTransition(action.status)}
                                        className={`nb-btn ${action.style}`}
                                    >
                                        {action.label}
                                    </button>
                                ))}
                        </div>

                        {pageErrors.allocation && (
                            <div className="nb-card-muted bg-rose-200 p-3 text-sm font-bold text-black">
                                {pageErrors.allocation}
                            </div>
                        )}

                        {pageErrors.status && (
                            <div className="nb-card-muted bg-rose-200 p-3 text-sm font-bold text-black">
                                {pageErrors.status}
                            </div>
                        )}
                    </section>
                )}

                <div className="grid gap-6 lg:grid-cols-12">
                    {/* Critérios */}
                    <section className="nb-card flex flex-col gap-4 p-5 lg:col-span-7">
                        <div>
                            <h2 className="text-base font-black uppercase">Critérios de pontuação</h2>
                            <p className="text-xs opacity-75">Ordenados pela prioridade de desempate</p>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full border-collapse text-left text-sm">
                                <thead>
                                    <tr className="border-b-2 border-current text-xs font-black uppercase">
                                        <th className="py-2 pr-3">#</th>
                                        <th className="py-2 pr-3">Critério</th>
                                        <th className="py-2 pr-3">Chave</th>
                                        <th className="py-2 text-right">Faixa</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {challenge.criteria.map((criterion, index) => (
                                        <tr
                                            key={criterion.id}
                                            className="border-b border-current/20 last:border-b-0"
                                        >
                                            <td className="py-3 pr-3 font-black">{index + 1}</td>
                                            <td className="py-3 pr-3 font-bold">{criterion.name}</td>
                                            <td className="py-3 pr-3">
                                                <span className="nb-code">{criterion.key}</span>
                                            </td>
                                            <td className="py-3 text-right font-mono text-xs font-bold">
                                                {criterion.min_score} – {criterion.max_score}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </section>

                    {/* Coluna direita: Banca (Admin) ou Submissão (Candidato) */}
                    <div className="flex flex-col gap-6 lg:col-span-5">
                        {challenge.evaluators.length > 0 && (
                            <section className="nb-card flex flex-col gap-3 p-5">
                                <div className="flex items-center gap-2">
                                    <Users className="size-4" />
                                    <h2 className="text-base font-black uppercase">Avaliadores vinculados</h2>
                                </div>

                                <ul className="flex flex-col gap-2">
                                    {challenge.evaluators.map((evaluator) => (
                                        <li key={evaluator.id} className="nb-card-muted px-3 py-2">
                                            <p className="text-sm font-bold">{evaluator.name}</p>
                                            <p className="text-xs opacity-75">{evaluator.email}</p>
                                        </li>
                                    ))}
                                </ul>
                            </section>
                        )}

                        {mySubmission && (
                            <section className="nb-card flex flex-col gap-3 p-5">
                                <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2">
                                        <FileCheck2 className="size-4" />
                                        <h2 className="text-base font-black uppercase">Sua submissão</h2>
                                    </div>
                                    <span className="nb-badge bg-emerald-300">Enviada</span>
                                </div>

                                <p className="text-base font-bold">{mySubmission.title}</p>
                                <p className="text-xs opacity-75">
                                    Enviada em {formatDateTime(mySubmission.submitted_at)}
                                </p>

                                {mySubmission.repository_url && (
                                    <a
                                        href={mySubmission.repository_url}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="inline-flex items-center gap-1.5 text-xs font-bold underline"
                                    >
                                        <ExternalLink className="size-3.5" />
                                        {mySubmission.repository_url}
                                    </a>
                                )}

                                <Link href={`/submissions/${mySubmission.id}`} className="nb-btn nb-btn-secondary mt-1">
                                    Ver detalhes da submissão
                                </Link>
                            </section>
                        )}

                        {permissions.canSubmit && (
                            <section className="nb-card flex flex-col gap-4 p-5">
                                <div className="flex items-center gap-2">
                                    <Send className="size-4" />
                                    <h2 className="text-base font-black uppercase">Enviar submissão</h2>
                                </div>

                                {submissionErrors.submission && (
                                    <div className="nb-card-muted bg-rose-200 p-3 text-xs font-bold text-black">
                                        {submissionErrors.submission}
                                    </div>
                                )}

                                <form onSubmit={handleSubmission} className="flex flex-col gap-3">
                                    <div className="flex flex-col gap-1">
                                        <label htmlFor="submission-title" className="text-xs font-extrabold uppercase">
                                            Título da entrega
                                        </label>
                                        <input
                                            id="submission-title"
                                            type="text"
                                            className="nb-input"
                                            value={submissionForm.data.title}
                                            onChange={(e) => submissionForm.setData('title', e.target.value)}
                                            required
                                        />
                                        {submissionErrors.title && (
                                            <p className="text-xs font-bold text-rose-600">{submissionErrors.title}</p>
                                        )}
                                    </div>

                                    <div className="flex flex-col gap-1">
                                        <label htmlFor="submission-repo" className="text-xs font-extrabold uppercase">
                                            URL do repositório
                                        </label>
                                        <input
                                            id="submission-repo"
                                            type="url"
                                            className="nb-input"
                                            value={submissionForm.data.repository_url}
                                            onChange={(e) => submissionForm.setData('repository_url', e.target.value)}
                                            placeholder="https://github.com/..."
                                        />
                                        {submissionErrors.repository_url && (
                                            <p className="text-xs font-bold text-rose-600">
                                                {submissionErrors.repository_url}
                                            </p>
                                        )}
                                    </div>

                                    <div className="flex flex-col gap-1">
                                        <label htmlFor="submission-notes" className="text-xs font-extrabold uppercase">
                                            Observações
                                        </label>
                                        <textarea
                                            id="submission-notes"
                                            rows={3}
                                            className="nb-input"
                                            value={submissionForm.data.notes}
                                            onChange={(e) => submissionForm.setData('notes', e.target.value)}
                                        />
                                        {submissionErrors.notes && (
                                            <p className="text-xs font-bold text-rose-600">{submissionErrors.notes}</p>
                                        )}
                                    </div>

                                    <button
                                        type="submit"
                                        disabled={submissionForm.processing}
                                        className="nb-btn nb-btn-primary mt-1"
                                    >
                                        <Send className="size-4" />
                                        {submissionForm.processing ? 'Enviando...' : 'Enviar submissão'}
                                    </button>
                                </form>
                            </section>
                        )}
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}