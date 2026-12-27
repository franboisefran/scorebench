import { EvaluationCompletedPanel } from '@/components/scorebench/evaluation-show/evaluation-completed-panel';
import { EvaluationFormPanel } from '@/components/scorebench/evaluation-show/evaluation-form-panel';
import { EvaluationSubmissionCard } from '@/components/scorebench/evaluation-show/evaluation-submission-card';
import { type EvaluationChallengeSummary, type EvaluationSubmissionSummary } from '@/components/scorebench/evaluation-show/types';
import { FormulaPill } from '@/components/scorebench/formula-pill';
import { AssignmentStatusBadge, ChallengeStatusBadge } from '@/components/scorebench/status-badge';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { type AssignmentDetail } from '@/types/scorebench';
import { Head, Link, usePage } from '@inertiajs/react';
import { ArrowLeft, EyeOff } from 'lucide-react';

interface EvaluationShowProps {
    assignment: AssignmentDetail;
    challenge: EvaluationChallengeSummary;
    submission: EvaluationSubmissionSummary;
    canEvaluate: boolean;
}

export default function EvaluationsShow({ assignment, challenge, submission, canEvaluate }: EvaluationShowProps) {
    const { url } = usePage();
    const fromChallenge = new URLSearchParams(url.split('?')[1] ?? '').get('from') === 'challenge';

    const breadcrumbs: BreadcrumbItem[] = fromChallenge
        ? [
              { title: 'Desafios', href: '/challenges' },
              { title: challenge.title, href: `/challenges/${challenge.slug}` },
              { title: submission.title, href: `/evaluations/${assignment.id}?from=challenge` },
          ]
        : [
              { title: 'Avaliações', href: '/evaluations' },
              { title: submission.title, href: `/evaluations/${assignment.id}` },
          ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`Avaliação — ${submission.title}`} />

            <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 p-4 md:p-6">
                {fromChallenge ? (
                    <Link
                        href={`/challenges/${challenge.slug}`}
                        className="nb-back-link"
                        onStart={() => {
                            window.sessionStorage.setItem('scorebench:focus-submissions', '1');
                        }}
                    >
                        <ArrowLeft className="size-3.5" />
                        Voltar para fila de avaliações
                    </Link>
                ) : (
                    <Link href="/evaluations" className="nb-back-link">
                        <ArrowLeft className="size-3.5" />
                        Voltar para avaliações
                    </Link>
                )}

                <div className="nb-card overflow-hidden p-0">
                    <div className="nb-topbar">
                        <span className="font-mono text-[11px] font-black tracking-widest uppercase opacity-75">SCOREBENCH // AVALIAÇÃO TÉCNICA</span>
                        <span className="font-mono text-[11px] font-bold opacity-60">Alocação #{assignment.id}</span>
                    </div>

                    <div className="flex flex-col gap-4 p-5">
                        <div className="flex flex-wrap items-start justify-between gap-4">
                            <div className="flex flex-col gap-2">
                                <div className="flex flex-wrap items-center gap-2">
                                    <AssignmentStatusBadge status={assignment.status} label={assignment.status_label} />
                                    <ChallengeStatusBadge status={challenge.status} label={challenge.status_label} />
                                    {challenge.is_blind && (
                                        <span className="nb-badge bg-sky-200">
                                            <EyeOff className="size-3" />
                                            Avaliação cega
                                        </span>
                                    )}
                                    <span className="text-xs font-bold opacity-75">Avaliador: {assignment.evaluator.name}</span>
                                </div>
                                <h1 className="text-2xl font-black tracking-tight sm:text-3xl">{submission.title}</h1>
                                <p className="text-sm font-bold opacity-80">{challenge.title}</p>
                            </div>

                            <Link href={`/challenges/${challenge.slug}`} className="nb-btn nb-btn-secondary shrink-0 text-xs">
                                Ver desafio
                            </Link>
                        </div>

                        <div className="flex flex-wrap items-center gap-3 border-t border-black/15 pt-3 dark:border-white/15">
                            <span className="text-xs font-extrabold uppercase opacity-75">Fórmula de cálculo:</span>
                            <FormulaPill formula={challenge.formula} />
                        </div>
                    </div>
                </div>

                <div className="grid gap-6 lg:grid-cols-12">
                    <EvaluationSubmissionCard
                        assignmentId={assignment.id}
                        fromChallenge={fromChallenge}
                        submission={submission}
                        briefing={challenge.briefing}
                    />

                    <section className="nb-card flex flex-col gap-4 p-5 lg:col-span-7">
                        {assignment.status === 'completed' ? (
                            <EvaluationCompletedPanel assignment={assignment} />
                        ) : canEvaluate ? (
                            <EvaluationFormPanel assignmentId={assignment.id} submissionTitle={submission.title} criteria={challenge.criteria} />
                        ) : (
                            <div className="nb-card-muted flex flex-col gap-2 p-5">
                                <h2 className="text-base font-black uppercase">Avaliação pendente</h2>
                                <p className="text-sm opacity-80">
                                    Esta alocação ainda aguarda o lançamento de notas pelo avaliador responsável enquanto o desafio estiver em fase de
                                    avaliação
                                </p>
                            </div>
                        )}
                    </section>
                </div>
            </div>
        </AppLayout>
    );
}
