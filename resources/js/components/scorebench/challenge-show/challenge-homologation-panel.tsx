import { ApproveAllPendingModal } from '@/components/scorebench/challenge-show/homologation/approve-all-pending-modal';
import { ApproveSubmissionModal } from '@/components/scorebench/challenge-show/homologation/approve-submission-modal';
import { HomologationSubmissionCard } from '@/components/scorebench/challenge-show/homologation/homologation-submission-card';
import { RejectSubmissionModal } from '@/components/scorebench/challenge-show/homologation/reject-submission-modal';
import { ResolveAppealModal } from '@/components/scorebench/challenge-show/homologation/resolve-appeal-modal';
import { RevertHomologationModal } from '@/components/scorebench/challenge-show/homologation/revert-homologation-modal';
import {
    type AdminSubmissionItem,
    type ChallengeStatus,
    type EvaluatorSummary,
    type HomologationCounts,
    type HomologationRejectionMode,
    type HomologationStatus,
} from '@/types/scorebench';
import { router, usePage } from '@inertiajs/react';
import { CheckCheck, FileDown, ShieldCheck } from 'lucide-react';
import { useState } from 'react';

interface ChallengeHomologationPanelProps {
    challengeSlug: string;
    challengeStatus: ChallengeStatus;
    submissions: AdminSubmissionItem[];
    counts: HomologationCounts;
    evaluators: EvaluatorSummary[];
    evaluatorsPerSubmission: number;
    appealWindowHours?: number;
}

type SubmissionFilter = 'all' | HomologationStatus | 'appeals';

export function ChallengeHomologationPanel({
    challengeSlug,
    challengeStatus,
    submissions,
    counts,
    evaluators,
    evaluatorsPerSubmission,
    appealWindowHours = 48,
}: ChallengeHomologationPanelProps) {
    const pageErrors = usePage<{ errors: Record<string, string> }>().props.errors ?? {};
    const [filter, setFilter] = useState<SubmissionFilter>('all');
    const [processingId, setProcessingId] = useState<number | null>(null);
    const [approvingAll, setApprovingAll] = useState(false);

    // Modais de homologação, recurso e reversão
    const [approvingSubmission, setApprovingSubmission] = useState<AdminSubmissionItem | null>(null);
    const [approveAllModalOpen, setApproveAllModalOpen] = useState(false);
    const [rejectingSubmission, setRejectingSubmission] = useState<AdminSubmissionItem | null>(null);
    const [resolvingAppealSubmission, setResolvingAppealSubmission] = useState<AdminSubmissionItem | null>(null);
    const [revertingSubmission, setRevertingSubmission] = useState<AdminSubmissionItem | null>(null);
    const [expandedHistoryIds, setExpandedHistoryIds] = useState<Record<number, boolean>>({});

    const canManage = challengeStatus === 'open' || challengeStatus === 'evaluating';
    const pendingAppealsCount = counts.pending_appeals ?? 0;

    const filtered =
        filter === 'all'
            ? submissions
            : filter === 'appeals'
              ? submissions.filter((item) => item.appeal_status === 'pending')
              : submissions.filter((item) => item.homologation_status === filter);

    function handleToggleHistory(submissionId: number): void {
        setExpandedHistoryIds((prev) => ({
            ...prev,
            [submissionId]: !prev[submissionId],
        }));
    }

    function handleConfirmApprove(submissionId: number, notes: string): void {
        router.patch(
            `/challenges/${challengeSlug}/submissions/${submissionId}/homologation`,
            { status: 'approved', notes: notes.trim() === '' ? null : notes },
            {
                preserveScroll: true,
                onStart: () => setProcessingId(submissionId),
                onSuccess: () => setApprovingSubmission(null),
                onFinish: () => setProcessingId(null),
            },
        );
    }

    function handleConfirmReject(submissionId: number, rejectionMode: HomologationRejectionMode, notes: string): void {
        router.patch(
            `/challenges/${challengeSlug}/submissions/${submissionId}/homologation`,
            { status: 'rejected', rejection_mode: rejectionMode, notes },
            {
                preserveScroll: true,
                onStart: () => setProcessingId(submissionId),
                onSuccess: () => setRejectingSubmission(null),
                onFinish: () => setProcessingId(null),
            },
        );
    }

    function handleConfirmRevert(
        submissionId: number,
        targetStatus: HomologationStatus,
        rejectionMode: HomologationRejectionMode,
        notes: string,
    ): void {
        router.patch(
            `/challenges/${challengeSlug}/submissions/${submissionId}/homologation`,
            {
                status: targetStatus,
                rejection_mode: targetStatus === 'rejected' ? rejectionMode : null,
                notes,
                is_reversion: true,
            },
            {
                preserveScroll: true,
                onStart: () => setProcessingId(submissionId),
                onSuccess: () => setRevertingSubmission(null),
                onFinish: () => setProcessingId(null),
            },
        );
    }

    function handleResolveAppeal(submissionId: number, decision: 'grant' | 'deny', notes: string): void {
        router.post(
            `/challenges/${challengeSlug}/submissions/${submissionId}/appeal/resolve`,
            { decision, notes: notes.trim() === '' ? null : notes },
            {
                preserveScroll: true,
                onStart: () => setProcessingId(submissionId),
                onSuccess: () => setResolvingAppealSubmission(null),
                onFinish: () => setProcessingId(null),
            },
        );
    }

    function handleApproveAll(): void {
        router.post(
            `/challenges/${challengeSlug}/homologation/approve-all`,
            {},
            {
                preserveScroll: true,
                onStart: () => setApprovingAll(true),
                onSuccess: () => setApproveAllModalOpen(false),
                onFinish: () => setApprovingAll(false),
            },
        );
    }

    return (
        <>
            <section className="nb-card flex flex-col gap-4 p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                        <div className="flex items-center gap-2">
                            <ShieldCheck className="size-4" />
                            <h2 className="text-base font-black uppercase">Submissões, homologação e alocação</h2>
                        </div>
                        <p className="text-xs opacity-75">
                            Homologue entregas válidas, analise recursos e gerencie os avaliadores alocados em cada submissão
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        {canManage && counts.pending > 0 && (
                            <button
                                type="button"
                                disabled={approvingAll}
                                onClick={() => setApproveAllModalOpen(true)}
                                className="nb-btn nb-btn-primary text-xs"
                            >
                                <CheckCheck className="size-3.5" />
                                {approvingAll ? 'Homologando...' : `Homologar pendentes (${counts.pending})`}
                            </button>
                        )}

                        <a href={`/challenges/${challengeSlug}/homologation/pdf`} className="nb-btn nb-btn-secondary text-xs">
                            <FileDown className="size-3.5" />
                            Relatório PDF
                        </a>
                    </div>
                </div>

                {(pageErrors.homologation || pageErrors.manual_allocation) && (
                    <div className="nb-card-muted bg-rose-200 p-3 text-sm font-bold text-neutral-950">
                        {pageErrors.manual_allocation ?? pageErrors.homologation}
                    </div>
                )}

                <div className="flex flex-wrap items-center gap-2">
                    {(
                        [
                            { key: 'all', label: `Todas (${counts.total})` },
                            { key: 'pending', label: `Pendentes (${counts.pending})` },
                            { key: 'appeals', label: `Recursos (${pendingAppealsCount})` },
                            { key: 'approved', label: `Homologadas (${counts.approved})` },
                            { key: 'rejected', label: `Indeferidas (${counts.rejected})` },
                        ] as const
                    ).map((tab) => (
                        <button
                            key={tab.key}
                            type="button"
                            onClick={() => setFilter(tab.key)}
                            className={`nb-tab ${filter === tab.key ? 'nb-tab-active' : ''}`}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>

                {submissions.length === 0 ? (
                    <p className="text-xs opacity-70">Nenhuma submissão enviada pelos candidatos ainda</p>
                ) : filtered.length === 0 ? (
                    <p className="text-xs opacity-70">Nenhuma submissão neste filtro</p>
                ) : (
                    <div className="flex flex-col gap-3">
                        {filtered.map((submission) => (
                            <HomologationSubmissionCard
                                key={submission.id}
                                challengeSlug={challengeSlug}
                                submission={submission}
                                evaluators={evaluators}
                                evaluatorsPerSubmission={evaluatorsPerSubmission}
                                canManage={canManage}
                                isBusy={processingId === submission.id}
                                historyOpen={Boolean(expandedHistoryIds[submission.id])}
                                onToggleHistory={handleToggleHistory}
                                onApprove={setApprovingSubmission}
                                onReject={setRejectingSubmission}
                                onResolveAppeal={setResolvingAppealSubmission}
                                onRevert={setRevertingSubmission}
                            />
                        ))}
                    </div>
                )}
            </section>

            <ApproveSubmissionModal
                submission={approvingSubmission}
                processing={approvingSubmission !== null && processingId === approvingSubmission.id}
                onClose={() => setApprovingSubmission(null)}
                onConfirm={handleConfirmApprove}
            />

            <ApproveAllPendingModal
                open={approveAllModalOpen}
                pendingCount={counts.pending}
                processing={approvingAll}
                onClose={() => setApproveAllModalOpen(false)}
                onConfirm={handleApproveAll}
            />

            <RejectSubmissionModal
                submission={rejectingSubmission}
                appealWindowHours={appealWindowHours}
                processing={rejectingSubmission !== null && processingId === rejectingSubmission.id}
                onClose={() => setRejectingSubmission(null)}
                onConfirm={handleConfirmReject}
            />

            <ResolveAppealModal
                submission={resolvingAppealSubmission}
                processing={resolvingAppealSubmission !== null && processingId === resolvingAppealSubmission.id}
                onClose={() => setResolvingAppealSubmission(null)}
                onResolve={handleResolveAppeal}
            />

            <RevertHomologationModal
                submission={revertingSubmission}
                appealWindowHours={appealWindowHours}
                processing={revertingSubmission !== null && processingId === revertingSubmission.id}
                onClose={() => setRevertingSubmission(null)}
                onConfirm={handleConfirmRevert}
            />
        </>
    );
}
