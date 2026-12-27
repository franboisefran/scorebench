import { ChallengeAdminControls } from '@/components/scorebench/challenge-show/challenge-admin-controls';
import { ChallengeAmendmentsBanner, ChallengeAmendmentsPanel } from '@/components/scorebench/challenge-show/challenge-amendments-panel';
import { ChallengeHeaderCard } from '@/components/scorebench/challenge-show/challenge-header-card';
import { ChallengeHomologationPanel } from '@/components/scorebench/challenge-show/challenge-homologation-panel';
import { ChallengeInvitationsPanel } from '@/components/scorebench/challenge-show/challenge-invitations-panel';
import { ChallengeMetricsGrid } from '@/components/scorebench/challenge-show/challenge-metrics-grid';
import { ChallengeSubmissionPanel } from '@/components/scorebench/challenge-show/challenge-submission-panel';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem, type SharedData } from '@/types';
import {
    type AdminSubmissionItem,
    type ChallengeDetail,
    type ChallengeEnrollmentSummary,
    type ChallengePermissions,
    type EvaluatorSummary,
    type HomologationCounts,
    type SubmissionSummary,
} from '@/types/scorebench';
import { Head, Link, usePage } from '@inertiajs/react';
import { ArrowLeft, ListOrdered, ShieldCheck, Users } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

interface ChallengeShowProps {
    challenge: ChallengeDetail;
    availableEvaluators: EvaluatorSummary[];
    submissions?: AdminSubmissionItem[];
    homologationCounts?: HomologationCounts;
    myEnrollment?: ChallengeEnrollmentSummary | null;
    mySubmission: SubmissionSummary | null;
    permissions: ChallengePermissions;
}

type AdminTab = 'overview' | 'submissions' | 'board';

const EMPTY_HOMOLOGATION_COUNTS: HomologationCounts = {
    total: 0,
    pending: 0,
    approved: 0,
    rejected: 0,
    pending_appeals: 0,
};

export default function ChallengesShow({
    challenge,
    availableEvaluators,
    submissions = [],
    homologationCounts = EMPTY_HOMOLOGATION_COUNTS,
    myEnrollment = null,
    mySubmission,
    permissions,
}: ChallengeShowProps) {
    const { auth } = usePage<SharedData>().props;
    const isCandidate = auth.user?.role === 'candidate';

    const initialTab: AdminTab =
        challenge.status === 'draft' ? 'board' : challenge.status === 'open' || challenge.status === 'evaluating' ? 'submissions' : 'overview';

    const [activeTab, setActiveTab] = useState<AdminTab>(initialTab);

    const tabsSectionRef = useRef<HTMLDivElement>(null);
    const showSubmissionsTab = permissions.canUpdate && challenge.status !== 'draft';

    useEffect(() => {
        const scrollToTabs = () =>
            window.setTimeout(() => {
                tabsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }, 80);

        if (window.sessionStorage.getItem('scorebench:focus-board') === '1') {
            window.sessionStorage.removeItem('scorebench:focus-board');
            setActiveTab('board');
            const timer = scrollToTabs();
            return () => window.clearTimeout(timer);
        }

        if (window.sessionStorage.getItem('scorebench:focus-submissions') === '1') {
            window.sessionStorage.removeItem('scorebench:focus-submissions');

            if (showSubmissionsTab) {
                setActiveTab('submissions');
                const timer = scrollToTabs();
                return () => window.clearTimeout(timer);
            }
        }
    }, [showSubmissionsTab]);

    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Desafios', href: '/challenges' },
        { title: challenge.title, href: `/challenges/${challenge.slug}` },
    ];

    const criteriaSection = (
        <section className="nb-card flex flex-col gap-4 p-5">
            <div>
                <div className="flex items-center gap-2">
                    <ListOrdered className="size-4" />
                    <h2 className="text-base font-black uppercase">Critérios de pontuação</h2>
                </div>
                <p className="mt-0.5 text-xs opacity-75">Ordenados pela prioridade de desempate determinístico</p>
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
                            <tr key={criterion.id} className="border-b border-current/20 last:border-b-0">
                                <td className="py-3 pr-3">
                                    <span className="inline-flex items-center rounded-xs border-2 border-black bg-[#faf7f0] px-1.5 py-0.5 font-mono text-xs font-black text-neutral-950">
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
    );

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={challenge.title} />

            <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 p-4 md:p-6">
                <Link href="/challenges" className="nb-back-link">
                    <ArrowLeft className="size-3.5" />
                    Voltar para desafios
                </Link>

                <ChallengeHeaderCard challenge={challenge} permissions={permissions} />

                <ChallengeAmendmentsBanner amendments={challenge.amendments ?? []} />

                <ChallengeMetricsGrid
                    enrolledCandidatesCount={challenge.enrolled_candidates_count}
                    submissionsCount={challenge.submissions_count}
                    evaluatorsCount={challenge.evaluators_count}
                    evaluatorsPerSubmission={challenge.evaluators_per_submission}
                    assignmentsCount={challenge.assignments_count}
                />

                <ChallengeAdminControls
                    slug={challenge.slug}
                    status={challenge.status}
                    evaluatorsCount={challenge.evaluators_count}
                    evaluatorsPerSubmission={challenge.evaluators_per_submission}
                    assignmentsCount={challenge.assignments_count}
                    pendingInvitationsCount={challenge.pending_invitations_count}
                    approvedSubmissionsCount={homologationCounts.approved}
                    pendingHomologationCount={homologationCounts.pending}
                    deletableAfter={challenge.deletable_after}
                    canDeleteNow={challenge.can_delete_now}
                    deleteCooldownDays={challenge.delete_cooldown_days}
                    permissions={permissions}
                    onOpenBoardTab={() => {
                        setActiveTab('board');
                        window.requestAnimationFrame(() => {
                            tabsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                        });
                    }}
                    isBoardTabActive={activeTab === 'board'}
                    pendingAppealsCount={homologationCounts.pending_appeals ?? 0}
                />

                {permissions.canUpdate ? (
                    <div ref={tabsSectionRef} className="flex scroll-mt-4 flex-col gap-5">
                        {/* Barra de abas do administrador */}
                        <div className="flex flex-wrap items-center gap-2 border-b-2 border-black/15 pb-3 dark:border-white/15">
                            <button
                                type="button"
                                onClick={() => setActiveTab('overview')}
                                className={`nb-tab ${activeTab === 'overview' ? 'nb-tab-active' : ''}`}
                            >
                                <ListOrdered className="size-3.5" />
                                Visão geral
                            </button>

                            {showSubmissionsTab && (
                                <button
                                    type="button"
                                    onClick={() => setActiveTab('submissions')}
                                    className={`nb-tab ${activeTab === 'submissions' ? 'nb-tab-active' : ''}`}
                                >
                                    <ShieldCheck className="size-3.5" />
                                    Submissões e homologação
                                    <span className="rounded-xs border border-black bg-white px-1.5 py-0.5 font-mono text-[10px] font-black text-neutral-950">
                                        {homologationCounts.total}
                                    </span>
                                    {homologationCounts.pending > 0 && (
                                        <span className="rounded-xs border border-black bg-orange-300 px-1.5 py-0.5 font-mono text-[10px] font-black text-neutral-950">
                                            {homologationCounts.pending} pend.
                                        </span>
                                    )}
                                    {(homologationCounts.pending_appeals ?? 0) > 0 && (
                                        <span className="rounded-xs border border-black bg-amber-300 px-1.5 py-0.5 font-mono text-[10px] font-black text-neutral-950">
                                            {homologationCounts.pending_appeals} rec.
                                        </span>
                                    )}
                                </button>
                            )}

                            <button
                                type="button"
                                onClick={() => setActiveTab('board')}
                                className={`nb-tab ${activeTab === 'board' ? 'nb-tab-active' : ''}`}
                            >
                                <Users className="size-3.5" />
                                Banca e convites
                                <span className="rounded-xs border border-black bg-white px-1.5 py-0.5 font-mono text-[10px] font-black text-neutral-950">
                                    {challenge.evaluators_count}/{challenge.evaluators_per_submission}
                                </span>
                                {challenge.pending_invitations_count > 0 && (
                                    <span className="rounded-xs border border-black bg-orange-300 px-1.5 py-0.5 font-mono text-[10px] font-black text-neutral-950">
                                        {challenge.pending_invitations_count} conv.
                                    </span>
                                )}
                            </button>
                        </div>

                        {activeTab === 'overview' && criteriaSection}

                        {activeTab === 'submissions' && showSubmissionsTab && (
                            <ChallengeHomologationPanel
                                challengeSlug={challenge.slug}
                                challengeStatus={challenge.status}
                                submissions={submissions}
                                counts={homologationCounts}
                                evaluators={challenge.evaluators}
                                evaluatorsPerSubmission={challenge.evaluators_per_submission}
                                appealWindowHours={challenge.appeal_window_hours}
                            />
                        )}

                        {activeTab === 'board' && (
                            <div className="grid items-start gap-6 lg:grid-cols-12">
                                <section className="nb-card flex flex-col gap-3 p-5 lg:col-span-4">
                                    <div className="flex items-center justify-between gap-2">
                                        <div className="flex items-center gap-2">
                                            <Users className="size-4" />
                                            <h2 className="text-base font-black uppercase">Banca confirmada</h2>
                                        </div>
                                        <span className="font-mono text-xs font-bold opacity-65">
                                            {challenge.evaluators.length} / {challenge.evaluators_per_submission}
                                        </span>
                                    </div>

                                    {challenge.evaluators.length === 0 ? (
                                        <p className="rounded-md border-2 border-dashed border-black/30 px-3 py-6 text-center text-xs font-semibold opacity-70">
                                            Nenhum avaliador confirmou participação ainda - envie ou aguarde a resposta dos convites ao lado
                                        </p>
                                    ) : (
                                        <ul className="flex flex-col gap-2.5">
                                            {challenge.evaluators.map((evaluator) => (
                                                <li key={evaluator.id} className="nb-card-muted flex items-center gap-3 px-3.5 py-2.5">
                                                    <div className="flex size-8 shrink-0 items-center justify-center rounded-sm border-2 border-black bg-emerald-200 font-mono text-xs font-black text-neutral-950">
                                                        {evaluator.name.slice(0, 1).toUpperCase()}
                                                    </div>
                                                    <div className="min-w-0">
                                                        <p className="truncate text-sm font-black">{evaluator.name}</p>
                                                        <p className="mt-0.5 truncate text-xs font-semibold opacity-75">{evaluator.email}</p>
                                                    </div>
                                                </li>
                                            ))}
                                        </ul>
                                    )}
                                </section>

                                <div className="lg:col-span-8">
                                    <ChallengeInvitationsPanel
                                        challengeTitle={challenge.title}
                                        challengeSlug={challenge.slug}
                                        challengeStatus={challenge.status}
                                        invitationDeadline={challenge.invitation_deadline}
                                        isPastInvitationDeadline={challenge.is_past_invitation_deadline}
                                        availableEvaluators={availableEvaluators}
                                        invitations={challenge.invitations}
                                    />
                                </div>
                            </div>
                        )}
                    </div>
                ) : mySubmission ? (
                    <div className="grid items-start gap-6 lg:grid-cols-12">
                        <div className="lg:col-span-7">{criteriaSection}</div>
                        <div className="lg:col-span-5">
                            <ChallengeSubmissionPanel
                                challenge={challenge}
                                mySubmission={mySubmission}
                                myEnrollment={myEnrollment}
                                permissions={permissions}
                            />
                        </div>
                    </div>
                ) : (
                    <div className="flex flex-col gap-6">
                        {criteriaSection}
                        {isCandidate && (
                            <ChallengeSubmissionPanel
                                challenge={challenge}
                                mySubmission={null}
                                myEnrollment={myEnrollment}
                                permissions={permissions}
                            />
                        )}
                    </div>
                )}

                <ChallengeAmendmentsPanel amendments={challenge.amendments ?? []} />
            </div>
        </AppLayout>
    );
}
