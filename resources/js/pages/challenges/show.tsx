import { ChallengeAdminControls } from '@/components/scorebench/challenge-show/challenge-admin-controls';
import { ChallengeHeaderCard } from '@/components/scorebench/challenge-show/challenge-header-card';
import { ChallengeMetricsGrid } from '@/components/scorebench/challenge-show/challenge-metrics-grid';
import { ChallengeSubmissionPanel } from '@/components/scorebench/challenge-show/challenge-submission-panel';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { type ChallengeDetail, type ChallengePermissions, type SubmissionSummary } from '@/types/scorebench';
import { Head } from '@inertiajs/react';
import { ListOrdered, Users } from 'lucide-react';

interface ChallengeShowProps {
    challenge: ChallengeDetail;
    mySubmission: SubmissionSummary | null;
    permissions: ChallengePermissions;
}

export default function ChallengesShow({ challenge, mySubmission, permissions }: ChallengeShowProps) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Desafios', href: '/challenges' },
        { title: challenge.title, href: `/challenges/${challenge.slug}` },
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={challenge.title} />

            <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-4 md:p-6">
                <ChallengeHeaderCard challenge={challenge} permissions={permissions} />

                <ChallengeMetricsGrid
                    submissionsCount={challenge.submissions_count}
                    evaluatorsCount={challenge.evaluators_count}
                    evaluatorsPerSubmission={challenge.evaluators_per_submission}
                    assignmentsCount={challenge.assignments_count}
                />

                <ChallengeAdminControls slug={challenge.slug} status={challenge.status} permissions={permissions} />

                <div className="grid gap-6 lg:grid-cols-12">
                    <section className="nb-card flex flex-col gap-4 p-5 lg:col-span-7">
                        <div>
                            <div className="flex items-center gap-2">
                                <ListOrdered className="size-4" />
                                <h2 className="text-base font-black uppercase">Critérios de pontuação</h2>
                            </div>
                            <p className="mt-0.5 text-xs opacity-75">Ordenados pela prioridade de desempate</p>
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
                                            <td className="py-3 pr-3">
                                                <span className="inline-flex items-center rounded-xs border-2 border-black bg-amber-300 px-1.5 py-0.5 font-mono text-xs font-black text-neutral-950">
                                                    #{index + 1}
                                                </span>
                                            </td>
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

                    <div className="flex flex-col gap-6 lg:col-span-5">
                        {challenge.evaluators.length > 0 && (
                            <section className="nb-card flex flex-col gap-3 p-5">
                                <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2">
                                        <Users className="size-4" />
                                        <h2 className="text-base font-black uppercase">Avaliadores vinculados</h2>
                                    </div>
                                    <span className="font-mono text-xs font-bold opacity-65">
                                        {challenge.evaluators.length}
                                    </span>
                                </div>

                                <ul className="flex flex-col gap-2.5">
                                    {challenge.evaluators.map((evaluator) => (
                                        <li
                                            key={evaluator.id}
                                            className="nb-card-muted flex items-center gap-3 px-3.5 py-2.5"
                                        >
                                            <div className="flex size-8 shrink-0 items-center justify-center rounded-sm border-2 border-black bg-sky-200 font-mono text-xs font-black text-neutral-950">
                                                {evaluator.name.slice(0, 1).toUpperCase()}
                                            </div>
                                            <div className="min-w-0">
                                                <p className="truncate text-sm font-black">{evaluator.name}</p>
                                                <p className="mt-0.5 truncate text-xs font-semibold opacity-75">
                                                    {evaluator.email}
                                                </p>
                                            </div>
                                        </li>
                                    ))}
                                </ul>
                            </section>
                        )}

                        <ChallengeSubmissionPanel
                            challenge={challenge}
                            mySubmission={mySubmission}
                            permissions={permissions}
                        />
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}