import { FormulaPill } from '@/components/scorebench/formula-pill';
import { AssignmentStatusBadge, ChallengeStatusBadge } from '@/components/scorebench/status-badge';
import AppLayout from '@/layouts/app-layout';
import { formatDateTime, formatFileSize } from '@/lib/scorebench';
import { type BreadcrumbItem } from '@/types';
import {
    type AssignmentDetail,
    type ChallengeStatus,
    type CriterionItem,
    type FileAttachment,
} from '@/types/scorebench';
import { Head, Link, useForm } from '@inertiajs/react';
import {
    ArrowLeft,
    CheckCircle2,
    Code2,
    Download,
    ExternalLink,
    FileArchive,
    FileText,
    Globe,
    MessageSquare,
    Paperclip,
    Send,
    User,
} from 'lucide-react';
import { type SubmitEvent } from 'react';

interface EvaluationChallengeSummary {
    id: number;
    title: string;
    slug: string;
    formula: string;
    status: ChallengeStatus;
    status_label: string;
    briefing: FileAttachment | null;
    criteria: CriterionItem[];
}

interface EvaluationSubmissionSummary {
    id: number;
    title: string;
    repository_url: string | null;
    tech_stack: string | null;
    demo_url: string | null;
    archive: FileAttachment | null;
    notes: string | null;
    submitted_at: string;
    candidate_name: string;
}

interface EvaluationShowProps {
    assignment: AssignmentDetail;
    challenge: EvaluationChallengeSummary;
    submission: EvaluationSubmissionSummary;
    canEvaluate: boolean;
}

type EvaluationFormData = {
    scores: Record<string, string>;
    comments: Record<string, string>;
    feedback: string;
};

function formatScore(value: number | null): string {
    if (value === null) {
        return '—';
    }

    return Number(value.toFixed(4)).toLocaleString('pt-BR', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 4,
    });
}

export default function EvaluationsShow({
    assignment,
    challenge,
    submission,
    canEvaluate,
}: EvaluationShowProps) {
    const initialScores: Record<string, string> = {};
    const initialComments: Record<string, string> = {};

    for (const criterion of challenge.criteria) {
        initialScores[criterion.key] = '';
        initialComments[criterion.key] = '';
    }

    const { data, setData, post, processing, errors } = useForm<EvaluationFormData>({
        scores: initialScores,
        comments: initialComments,
        feedback: '',
    });

    const errorMap = errors as Record<string, string | undefined>;
    const archiveSize = formatFileSize(submission.archive?.size ?? null);
    const briefingSize = formatFileSize(challenge.briefing?.size ?? null);

    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Avaliações', href: '/evaluations' },
        { title: submission.title, href: `/evaluations/${assignment.id}` },
    ];

    function handleSubmit(event: SubmitEvent<HTMLFormElement>): void {
        event.preventDefault();
        post(`/evaluations/${assignment.id}/submit`, {
            preserveScroll: true,
        });
    }

    function updateScore(criterionKey: string, value: string): void {
        setData('scores', {
            ...data.scores,
            [criterionKey]: value,
        });
    }

    function updateComment(criterionKey: string, value: string): void {
        setData('comments', {
            ...data.comments,
            [criterionKey]: value,
        });
    }

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`Avaliação — ${submission.title}`} />

            <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-4 md:p-6">
                {/* Cabeçalho editorial */}
                <div className="nb-card overflow-hidden p-0">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-black bg-[#fbf8f2] px-5 py-2 dark:border-neutral-700 dark:bg-neutral-900">
                        <span className="font-mono text-[11px] font-black tracking-widest uppercase opacity-75">
                            SCOREBENCH // AVALIAÇÃO TÉCNICA
                        </span>
                        <span className="font-mono text-[11px] font-bold opacity-60">Alocação #{assignment.id}</span>
                    </div>

                    <div className="flex flex-col gap-4 p-5">
                        <div className="flex flex-wrap items-start justify-between gap-4">
                            <div className="flex flex-col gap-2">
                                <div className="flex flex-wrap items-center gap-2">
                                    <AssignmentStatusBadge
                                        status={assignment.status}
                                        label={assignment.status_label}
                                    />
                                    <ChallengeStatusBadge status={challenge.status} label={challenge.status_label} />
                                    <span className="text-xs font-bold opacity-75">
                                        Avaliador: {assignment.evaluator.name}
                                    </span>
                                </div>
                                <h1 className="text-2xl font-black tracking-tight sm:text-3xl">{submission.title}</h1>
                                <p className="text-sm font-bold opacity-80">{challenge.title}</p>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                                <Link href="/evaluations" className="nb-btn nb-btn-secondary">
                                    <ArrowLeft className="size-4" />
                                    Fila de avaliações
                                </Link>
                                <Link href={`/challenges/${challenge.slug}`} className="nb-btn nb-btn-secondary">
                                    Ver desafio
                                </Link>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-3 border-t border-black/15 pt-3 dark:border-white/15">
                            <span className="text-xs font-extrabold uppercase opacity-75">Fórmula de cálculo:</span>
                            <FormulaPill formula={challenge.formula} />
                        </div>
                    </div>
                </div>

                <div className="grid gap-6 lg:grid-cols-12">
                    {/* Coluna esquerda: Dados da submissão */}
                    <section className="nb-card flex flex-col gap-4 p-5 lg:col-span-5">
                        <div className="flex items-center gap-2">
                            <FileText className="size-4" />
                            <h2 className="text-base font-black uppercase">Entrega do candidato</h2>
                        </div>

                        <div className="nb-card-muted flex items-center gap-2.5 p-3">
                            <User className="size-4 shrink-0" />
                            <div className="min-w-0">
                                <p className="text-[11px] font-extrabold uppercase opacity-70">Candidato</p>
                                <p className="truncate text-sm font-bold">{submission.candidate_name}</p>
                                <p className="text-xs opacity-75">
                                    Enviada em {formatDateTime(submission.submitted_at)}
                                </p>
                            </div>
                        </div>

                        {submission.tech_stack && (
                            <div className="flex flex-col gap-1.5">
                                <p className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase opacity-70">
                                    <Code2 className="size-3.5" />
                                    Stack utilizada
                                </p>
                                <p className="w-fit rounded-sm border-2 border-black bg-[#fbf8f2] px-2 py-0.5 font-mono text-xs font-bold text-neutral-950 dark:border-neutral-600 dark:bg-neutral-800 dark:text-neutral-100">
                                    {submission.tech_stack}
                                </p>
                            </div>
                        )}

                        <div className="flex flex-col gap-1.5">
                            <p className="text-xs font-extrabold uppercase opacity-70">Repositório</p>
                            {submission.repository_url ? (
                                <a
                                    href={submission.repository_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="nb-code max-w-full gap-2 underline hover:bg-amber-300 hover:text-black"
                                >
                                    <ExternalLink className="size-3.5 shrink-0" />
                                    <span className="truncate">{submission.repository_url}</span>
                                </a>
                            ) : (
                                <p className="text-sm opacity-75">Nenhum repositório informado</p>
                            )}
                        </div>

                        {submission.demo_url && (
                            <div className="flex flex-col gap-1.5">
                                <p className="text-xs font-extrabold uppercase opacity-70">Demonstração / Swagger</p>
                                <a
                                    href={submission.demo_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="nb-code max-w-full gap-2 underline hover:bg-sky-200 hover:text-black"
                                >
                                    <Globe className="size-3.5 shrink-0" />
                                    <span className="truncate">{submission.demo_url}</span>
                                </a>
                            </div>
                        )}

                        {submission.archive && (
                            <div className="flex flex-col gap-1.5">
                                <p className="text-xs font-extrabold uppercase opacity-70">Arquivo da entrega</p>
                                <a
                                    href={submission.archive.download_url}
                                    className="nb-card-interactive flex items-center justify-between gap-2 px-3 py-2.5"
                                >
                                    <div className="flex min-w-0 items-center gap-2">
                                        <FileArchive className="size-4 shrink-0" />
                                        <div className="min-w-0">
                                            <p className="truncate text-xs font-black">{submission.archive.name}</p>
                                            {archiveSize && (
                                                <p className="font-mono text-[11px] opacity-70">{archiveSize}</p>
                                            )}
                                        </div>
                                    </div>
                                    <span className="inline-flex shrink-0 items-center gap-1 text-xs font-extrabold uppercase underline">
                                        <Download className="size-3.5" />
                                        .zip
                                    </span>
                                </a>
                            </div>
                        )}

                        {challenge.briefing && (
                            <div className="flex flex-col gap-1.5">
                                <p className="text-xs font-extrabold uppercase opacity-70">Especificação do desafio</p>
                                <a
                                    href={challenge.briefing.download_url}
                                    className="nb-card-interactive flex items-center justify-between gap-2 px-3 py-2.5"
                                >
                                    <div className="flex min-w-0 items-center gap-2">
                                        <Paperclip className="size-4 shrink-0" />
                                        <div className="min-w-0">
                                            <p className="truncate text-xs font-black">{challenge.briefing.name}</p>
                                            {briefingSize && (
                                                <p className="font-mono text-[11px] opacity-70">{briefingSize}</p>
                                            )}
                                        </div>
                                    </div>
                                    <span className="inline-flex shrink-0 items-center gap-1 text-xs font-extrabold uppercase underline">
                                        <Download className="size-3.5" />
                                        Edital
                                    </span>
                                </a>
                            </div>
                        )}

                        <div className="flex flex-col gap-1.5">
                            <p className="text-xs font-extrabold uppercase opacity-70">Observações</p>
                            {submission.notes ? (
                                <div className="nb-card-muted whitespace-pre-wrap p-3.5 text-sm leading-relaxed">
                                    {submission.notes}
                                </div>
                            ) : (
                                <p className="text-sm opacity-75">Sem observações adicionais</p>
                            )}
                        </div>

                        <Link href={`/submissions/${submission.id}`} className="nb-btn nb-btn-secondary mt-auto">
                            Abrir página da submissão
                        </Link>
                    </section>

                    {/* Coluna direita: Formulário ou Resumo da Avaliação */}
                    <section className="nb-card flex flex-col gap-4 p-5 lg:col-span-7">
                        {assignment.status === 'completed' ? (
                            <>
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                    <div className="flex items-center gap-2">
                                        <CheckCircle2 className="size-5" />
                                        <h2 className="text-base font-black uppercase">Avaliação concluída</h2>
                                    </div>
                                    <span className="nb-badge bg-amber-300 text-sm text-neutral-950">
                                        Nota calculada: {formatScore(assignment.computed_score)}
                                    </span>
                                </div>

                                {assignment.completed_at && (
                                    <p className="text-xs font-semibold opacity-75">
                                        Concluída em {formatDateTime(assignment.completed_at)}
                                    </p>
                                )}

                                <div className="flex flex-col gap-3">
                                    {assignment.scores.map((item) => (
                                        <div key={item.criterion_id} className="nb-card-muted flex flex-col gap-2 p-4">
                                            <div className="flex items-center justify-between gap-3">
                                                <div>
                                                    <p className="font-bold">{item.criterion_name}</p>
                                                    <span className="nb-code mt-1">{item.criterion_key}</span>
                                                </div>
                                                <span className="nb-badge bg-emerald-300 text-sm text-neutral-950">
                                                    {formatScore(item.score)}
                                                </span>
                                            </div>

                                            {item.comment && (
                                                <p className="border-t border-dashed border-current/25 pt-2 text-sm opacity-85">
                                                    {item.comment}
                                                </p>
                                            )}
                                        </div>
                                    ))}
                                </div>

                                {assignment.feedback && (
                                    <div className="flex flex-col gap-1.5 pt-2">
                                        <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase opacity-75">
                                            <MessageSquare className="size-3.5" />
                                            Feedback geral
                                        </div>
                                        <div className="nb-card-muted whitespace-pre-wrap p-4 text-sm leading-relaxed">
                                            {assignment.feedback}
                                        </div>
                                    </div>
                                )}
                            </>
                        ) : canEvaluate ? (
                            <>
                                <div>
                                    <h2 className="text-base font-black uppercase">Lançar avaliação</h2>
                                    <p className="text-xs opacity-75">
                                        A nota final será calculada automaticamente no servidor a partir da fórmula do
                                        desafio
                                    </p>
                                </div>

                                {errorMap.scores && (
                                    <div className="nb-card-muted bg-rose-200 p-3 text-sm font-bold text-black">
                                        {errorMap.scores}
                                    </div>
                                )}

                                <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                                    {challenge.criteria.map((criterion) => (
                                        <div key={criterion.id} className="nb-card-muted flex flex-col gap-3 p-4">
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <div>
                                                    <label
                                                        htmlFor={`score-${criterion.key}`}
                                                        className="text-sm font-black"
                                                    >
                                                        {criterion.name}
                                                    </label>
                                                    <div className="mt-1 flex items-center gap-2">
                                                        <span className="nb-code">{criterion.key}</span>
                                                        <span className="text-xs font-bold opacity-75">
                                                            Faixa: {criterion.min_score} a {criterion.max_score}
                                                        </span>
                                                    </div>
                                                </div>

                                                <div className="w-32">
                                                    <input
                                                        id={`score-${criterion.key}`}
                                                        type="number"
                                                        step="0.01"
                                                        min={criterion.min_score}
                                                        max={criterion.max_score}
                                                        className="nb-input text-right font-mono font-black"
                                                        value={data.scores[criterion.key] ?? ''}
                                                        onChange={(e) => updateScore(criterion.key, e.target.value)}
                                                        required
                                                    />
                                                </div>
                                            </div>

                                            {errorMap[`scores.${criterion.key}`] && (
                                                <p className="text-xs font-bold text-rose-600">
                                                    {errorMap[`scores.${criterion.key}`]}
                                                </p>
                                            )}

                                            <div className="flex flex-col gap-1">
                                                <label
                                                    htmlFor={`comment-${criterion.key}`}
                                                    className="text-[11px] font-extrabold uppercase opacity-75"
                                                >
                                                    Comentário do critério (opcional)
                                                </label>
                                                <input
                                                    id={`comment-${criterion.key}`}
                                                    type="text"
                                                    className="nb-input"
                                                    value={data.comments[criterion.key] ?? ''}
                                                    onChange={(e) => updateComment(criterion.key, e.target.value)}
                                                />
                                                {errorMap[`comments.${criterion.key}`] && (
                                                    <p className="text-xs font-bold text-rose-600">
                                                        {errorMap[`comments.${criterion.key}`]}
                                                    </p>
                                                )}
                                            </div>
                                        </div>
                                    ))}

                                    <div className="flex flex-col gap-1.5">
                                        <label htmlFor="feedback" className="text-xs font-extrabold uppercase">
                                            Feedback geral (opcional)
                                        </label>
                                        <textarea
                                            id="feedback"
                                            rows={4}
                                            className="nb-input"
                                            value={data.feedback}
                                            onChange={(e) => setData('feedback', e.target.value)}
                                        />
                                        {errorMap.feedback && (
                                            <p className="text-xs font-bold text-rose-600">{errorMap.feedback}</p>
                                        )}
                                    </div>

                                    <div className="flex justify-end">
                                        <button type="submit" disabled={processing} className="nb-btn nb-btn-primary">
                                            <Send className="size-4" />
                                            {processing ? 'Enviando avaliação...' : 'Concluir avaliação'}
                                        </button>
                                    </div>
                                </form>
                            </>
                        ) : (
                            <div className="nb-card-muted flex flex-col gap-2 p-5">
                                <h2 className="text-base font-black uppercase">Avaliação pendente</h2>
                                <p className="text-sm opacity-80">
                                    Esta alocação ainda aguarda o lançamento de notas pelo avaliador responsável
                                    enquanto o desafio estiver em fase de avaliação
                                </p>
                            </div>
                        )}
                    </section>
                </div>
            </div>
        </AppLayout>
    );
}