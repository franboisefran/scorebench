import {
    ApproveAllPendingModal,
    ApproveSubmissionModal,
    RejectSubmissionModal,
    ResolveAppealModal,
    RevertHomologationModal,
} from '@/components/scorebench/challenge-show/homologation-modals';
import { HomologationTimeline } from '@/components/scorebench/homologation-timeline';
import { AppealStatusBadge, AssignmentStatusBadge, HomologationStatusBadge } from '@/components/scorebench/status-badge';
import { formatDateTime } from '@/lib/scorebench';
import {
    type AdminSubmissionItem,
    type ChallengeStatus,
    type EvaluatorSummary,
    type HomologationCounts,
    type HomologationRejectionMode,
    type HomologationStatus,
} from '@/types/scorebench';
import { Link, router, usePage } from '@inertiajs/react';
import {
    ArrowLeftRight,
    Check,
    CheckCheck,
    Clock,
    ExternalLink,
    FileArchive,
    FileDown,
    Gavel,
    History,
    Lock,
    RotateCcw,
    ShieldCheck,
    Trash2,
    UserPlus,
    Users,
    X,
} from 'lucide-react';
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

function formatScore(value: number | null): string {
    if (value === null) {
        return '—';
    }

    return Number(value.toFixed(4)).toLocaleString('pt-BR', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 4,
    });
}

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

    // Controle de alocação manual por submissão
    const [selectedEvaluatorBySubmission, setSelectedEvaluatorBySubmission] = useState<Record<number, string>>({});
    const [allocatingSubmissionId, setAllocatingSubmissionId] = useState<number | null>(null);
    const [reassigningAssignmentId, setReassigningAssignmentId] = useState<number | null>(null);
    const [reassignTargetEvaluatorId, setReassignTargetEvaluatorId] = useState('');
    const [busyAssignmentId, setBusyAssignmentId] = useState<number | null>(null);

    const canManage = challengeStatus === 'open' || challengeStatus === 'evaluating';
    const pendingAppealsCount = counts.pending_appeals ?? 0;

    const filtered =
        filter === 'all'
            ? submissions
            : filter === 'appeals'
              ? submissions.filter((item) => item.appeal_status === 'pending')
              : submissions.filter((item) => item.homologation_status === filter);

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

    function handleAssignEvaluator(submissionId: number): void {
        const selected = selectedEvaluatorBySubmission[submissionId];
        if (!selected) {
            return;
        }

        router.post(
            `/challenges/${challengeSlug}/submissions/${submissionId}/assignments`,
            { evaluator_id: Number(selected) },
            {
                preserveScroll: true,
                onStart: () => setAllocatingSubmissionId(submissionId),
                onSuccess: () => {
                    setSelectedEvaluatorBySubmission((prev) => ({ ...prev, [submissionId]: '' }));
                },
                onFinish: () => setAllocatingSubmissionId(null),
            },
        );
    }

    function handleConfirmReassign(submissionId: number, assignmentId: number): void {
        if (!reassignTargetEvaluatorId) {
            return;
        }

        router.patch(
            `/challenges/${challengeSlug}/submissions/${submissionId}/assignments/${assignmentId}`,
            { evaluator_id: Number(reassignTargetEvaluatorId) },
            {
                preserveScroll: true,
                onStart: () => setBusyAssignmentId(assignmentId),
                onSuccess: () => {
                    setReassigningAssignmentId(null);
                    setReassignTargetEvaluatorId('');
                },
                onFinish: () => setBusyAssignmentId(null),
            },
        );
    }

    function handleRemoveAssignment(submissionId: number, assignmentId: number): void {
        router.delete(`/challenges/${challengeSlug}/submissions/${submissionId}/assignments/${assignmentId}`, {
            preserveScroll: true,
            onStart: () => setBusyAssignmentId(assignmentId),
            onFinish: () => setBusyAssignmentId(null),
        });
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
                        {filtered.map((submission) => {
                            const isBusy = processingId === submission.id;
                            const isApproved = submission.homologation_status === 'approved';
                            const isLocked = isApproved || submission.has_completed_evaluations || submission.is_definitively_rejected;
                            const hasPendingAppeal = submission.appeal_status === 'pending';
                            const isDecided = submission.homologation_status !== 'pending';
                            const historyOpen = Boolean(expandedHistoryIds[submission.id]);

                            const assignedIds = new Set(submission.assignments.map((item) => item.evaluator_id));
                            const availableForSubmission = evaluators.filter((evaluator) => !assignedIds.has(evaluator.id));
                            const selectedEvaluatorId = selectedEvaluatorBySubmission[submission.id] ?? '';
                            const isAllocatingThis = allocatingSubmissionId === submission.id;

                            return (
                                <div key={submission.id} className="nb-card-muted flex flex-col gap-3 p-4">
                                    <div className="flex flex-wrap items-start justify-between gap-3">
                                        <div className="min-w-0 space-y-1.5">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <HomologationStatusBadge
                                                    status={submission.homologation_status}
                                                    label={submission.homologation_status_label}
                                                />

                                                {submission.appeal_status !== 'none' && (
                                                    <AppealStatusBadge status={submission.appeal_status} label={submission.appeal_status_label} />
                                                )}

                                                {submission.homologation_status === 'rejected' &&
                                                    submission.appeal_status === 'none' &&
                                                    submission.is_definitively_rejected && (
                                                        <span className="nb-badge bg-zinc-200 text-neutral-950">Definitivo</span>
                                                    )}

                                                {submission.homologation_status === 'rejected' &&
                                                    submission.appeal_status === 'none' &&
                                                    !submission.is_definitively_rejected &&
                                                    submission.appeal_allowed && (
                                                        <span className="nb-badge bg-sky-200 text-neutral-950">
                                                            <Clock className="size-3" />
                                                            {submission.allow_resubmission ? 'Ajuste liberado' : 'Recurso aberto'}
                                                        </span>
                                                    )}

                                                <Link href={`/submissions/${submission.id}`} className="text-sm font-black underline">
                                                    {submission.title}
                                                </Link>

                                                {submission.repository_url && (
                                                    <a
                                                        href={submission.repository_url}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="inline-flex items-center gap-1 text-xs font-bold underline opacity-75"
                                                    >
                                                        <ExternalLink className="size-3" />
                                                        Repo
                                                    </a>
                                                )}

                                                {submission.has_archive && (
                                                    <a
                                                        href={`/submissions/${submission.id}/archive`}
                                                        className="inline-flex items-center gap-1 text-xs font-bold underline opacity-75"
                                                    >
                                                        <FileArchive className="size-3" />
                                                        ZIP
                                                    </a>
                                                )}
                                            </div>

                                            <p className="text-xs font-semibold opacity-80">
                                                {submission.candidate_name} ({submission.candidate_email}) • Enviada em{' '}
                                                {formatDateTime(submission.submitted_at)}
                                            </p>

                                            {submission.homologation_notes && (
                                                <p
                                                    className={`rounded-xs border border-black/20 px-2.5 py-1 text-xs font-semibold text-neutral-950 ${
                                                        submission.homologation_status === 'rejected' ? 'bg-rose-100' : 'bg-emerald-100'
                                                    }`}
                                                >
                                                    {submission.homologation_status === 'rejected' ? 'Motivo: ' : 'Observação: '}
                                                    {submission.homologation_notes}
                                                </p>
                                            )}

                                            {submission.homologation_status === 'rejected' &&
                                                submission.appeal_status === 'none' &&
                                                submission.appeal_allowed &&
                                                submission.appeal_deadline &&
                                                !submission.appeal_window_expired && (
                                                    <p className="font-mono text-[11px] font-bold opacity-75">
                                                        Janela de recurso até {formatDateTime(submission.appeal_deadline)}
                                                    </p>
                                                )}

                                            {hasPendingAppeal && submission.appeal_reason && (
                                                <p className="rounded-xs border border-black/20 bg-amber-100 px-2.5 py-1.5 text-xs font-semibold text-neutral-950">
                                                    <strong>Recurso do candidato:</strong> {submission.appeal_reason}
                                                </p>
                                            )}
                                        </div>

                                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                                            {submission.homologation_events.length > 0 && (
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setExpandedHistoryIds((prev) => ({
                                                            ...prev,
                                                            [submission.id]: !prev[submission.id],
                                                        }))
                                                    }
                                                    className="nb-btn nb-btn-secondary px-2.5 py-1 text-xs"
                                                >
                                                    <History className="size-3.5" />
                                                    Histórico ({submission.homologation_events.length})
                                                </button>
                                            )}

                                            {canManage && !isLocked && (
                                                <>
                                                    {hasPendingAppeal ? (
                                                        <button
                                                            type="button"
                                                            disabled={isBusy}
                                                            onClick={() => setResolvingAppealSubmission(submission)}
                                                            className="nb-btn nb-btn-primary px-2.5 py-1 text-xs"
                                                        >
                                                            <Gavel className="size-3.5" />
                                                            Analisar recurso
                                                        </button>
                                                    ) : !isDecided ? (
                                                        <>
                                                            <button
                                                                type="button"
                                                                disabled={isBusy}
                                                                onClick={() => setApprovingSubmission(submission)}
                                                                className="nb-btn nb-btn-primary px-2.5 py-1 text-xs"
                                                            >
                                                                <Check className="size-3.5" />
                                                                Homologar
                                                            </button>

                                                            <button
                                                                type="button"
                                                                disabled={isBusy}
                                                                onClick={() => setRejectingSubmission(submission)}
                                                                className="nb-btn nb-btn-danger px-2.5 py-1 text-xs"
                                                            >
                                                                <X className="size-3.5" />
                                                                Indeferir
                                                            </button>
                                                        </>
                                                    ) : (
                                                        <button
                                                            type="button"
                                                            disabled={isBusy}
                                                            onClick={() => setRevertingSubmission(submission)}
                                                            className="nb-btn nb-btn-secondary px-2.5 py-1 text-xs"
                                                        >
                                                            <RotateCcw className="size-3.5" />
                                                            Reverter
                                                        </button>
                                                    )}
                                                </>
                                            )}
                                        </div>
                                    </div>

                                    {historyOpen && submission.homologation_events.length > 0 && (
                                        <div className="border-t border-black/15 pt-3 dark:border-white/15">
                                            <HomologationTimeline events={submission.homologation_events} />
                                        </div>
                                    )}

                                    {/* Alocação manual de avaliadores (submissões homologadas) */}
                                    {isApproved && (
                                        <div className="flex flex-col gap-2.5 border-t border-black/15 pt-3 dark:border-white/15">
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase opacity-75">
                                                    <Users className="size-3.5" />
                                                    Banca alocada ({submission.assignments.length}/{evaluatorsPerSubmission})
                                                </span>

                                                {submission.assignments.length > evaluatorsPerSubmission && (
                                                    <span className="font-mono text-[10px] font-bold uppercase opacity-65">
                                                        Inclui avaliador extra
                                                    </span>
                                                )}
                                            </div>

                                            {submission.assignments.length === 0 ? (
                                                <p className="text-xs opacity-65">
                                                    Nenhum avaliador alocado ainda — selecione abaixo ou use o botão “Alocar avaliadores” no topo
                                                </p>
                                            ) : (
                                                <div className="flex flex-col gap-2">
                                                    {submission.assignments.map((assignment) => {
                                                        const isCompleted = assignment.status === 'completed';
                                                        const isReassigningThis = reassigningAssignmentId === assignment.id;
                                                        const isAssignmentBusy = busyAssignmentId === assignment.id;

                                                        return (
                                                            <div
                                                                key={assignment.id}
                                                                className="flex flex-col gap-2 rounded-sm border border-black/25 bg-white px-3 py-2 dark:border-neutral-700 dark:bg-neutral-950"
                                                            >
                                                                <div className="flex flex-wrap items-center justify-between gap-2">
                                                                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                                                                        <AssignmentStatusBadge
                                                                            status={assignment.status}
                                                                            label={assignment.status_label}
                                                                        />
                                                                        <span className="truncate text-xs font-black">
                                                                            {assignment.evaluator_name}
                                                                        </span>
                                                                        <span className="hidden truncate font-mono text-[11px] opacity-65 sm:inline">
                                                                            ({assignment.evaluator_email})
                                                                        </span>
                                                                    </div>

                                                                    <div className="flex shrink-0 items-center gap-2">
                                                                        {isCompleted ? (
                                                                            <Link
                                                                                href={`/evaluations/${assignment.id}?from=challenge`}
                                                                                className="inline-flex items-center gap-1.5 font-mono text-xs font-black underline"
                                                                                title="Avaliação concluída e travada"
                                                                            >
                                                                                <Lock className="size-3 opacity-65" />
                                                                                Nota: {formatScore(assignment.computed_score)}
                                                                            </Link>
                                                                        ) : (
                                                                            <>
                                                                                <Link
                                                                                    href={`/evaluations/${assignment.id}?from=challenge`}
                                                                                    className="text-[11px] font-extrabold uppercase underline opacity-75 hover:opacity-100"
                                                                                >
                                                                                    Ver
                                                                                </Link>

                                                                                {canManage && !isReassigningThis && (
                                                                                    <>
                                                                                        {availableForSubmission.length > 0 && (
                                                                                            <button
                                                                                                type="button"
                                                                                                disabled={isAssignmentBusy}
                                                                                                onClick={() => {
                                                                                                    setReassigningAssignmentId(assignment.id);
                                                                                                    setReassignTargetEvaluatorId(
                                                                                                        String(availableForSubmission[0].id),
                                                                                                    );
                                                                                                }}
                                                                                                className="nb-btn nb-btn-secondary px-2 py-0.5 text-[11px]"
                                                                                                title="Trocar avaliador"
                                                                                            >
                                                                                                <ArrowLeftRight className="size-3" />
                                                                                                Trocar
                                                                                            </button>
                                                                                        )}

                                                                                        <button
                                                                                            type="button"
                                                                                            disabled={isAssignmentBusy}
                                                                                            onClick={() =>
                                                                                                handleRemoveAssignment(submission.id, assignment.id)
                                                                                            }
                                                                                            className="nb-btn nb-btn-danger px-2 py-0.5 text-[11px]"
                                                                                            title="Remover alocação pendente"
                                                                                        >
                                                                                            <Trash2 className="size-3" />
                                                                                        </button>
                                                                                    </>
                                                                                )}
                                                                            </>
                                                                        )}
                                                                    </div>
                                                                </div>

                                                                {isReassigningThis && (
                                                                    <div className="flex flex-wrap items-center gap-2 border-t border-black/15 pt-2 dark:border-white/15">
                                                                        <select
                                                                            aria-label="Novo avaliador"
                                                                            className="nb-input flex-1 py-1 text-xs font-bold"
                                                                            value={reassignTargetEvaluatorId}
                                                                            onChange={(e) => setReassignTargetEvaluatorId(e.target.value)}
                                                                        >
                                                                            {availableForSubmission.map((evaluator) => (
                                                                                <option key={evaluator.id} value={evaluator.id}>
                                                                                    {evaluator.name} ({evaluator.email})
                                                                                </option>
                                                                            ))}
                                                                        </select>

                                                                        <button
                                                                            type="button"
                                                                            disabled={isAssignmentBusy || !reassignTargetEvaluatorId}
                                                                            onClick={() => handleConfirmReassign(submission.id, assignment.id)}
                                                                            className="nb-btn nb-btn-primary px-2.5 py-1 text-xs"
                                                                        >
                                                                            Confirmar troca
                                                                        </button>

                                                                        <button
                                                                            type="button"
                                                                            disabled={isAssignmentBusy}
                                                                            onClick={() => {
                                                                                setReassigningAssignmentId(null);
                                                                                setReassignTargetEvaluatorId('');
                                                                            }}
                                                                            className="nb-btn nb-btn-secondary px-2.5 py-1 text-xs"
                                                                        >
                                                                            Cancelar
                                                                        </button>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            )}

                                            {canManage && availableForSubmission.length > 0 && (
                                                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                                                    <select
                                                        aria-label={`Alocar avaliador em ${submission.title}`}
                                                        className="nb-input flex-1 py-1.5 text-xs font-bold"
                                                        value={selectedEvaluatorId}
                                                        onChange={(e) =>
                                                            setSelectedEvaluatorBySubmission((prev) => ({
                                                                ...prev,
                                                                [submission.id]: e.target.value,
                                                            }))
                                                        }
                                                    >
                                                        <option value="">
                                                            {submission.assignments.length >= evaluatorsPerSubmission
                                                                ? 'Adicionar avaliador extra da banca (desempate)...'
                                                                : 'Selecionar avaliador confirmado da banca...'}
                                                        </option>
                                                        {availableForSubmission.map((evaluator) => (
                                                            <option key={evaluator.id} value={evaluator.id}>
                                                                {evaluator.name} ({evaluator.email})
                                                            </option>
                                                        ))}
                                                    </select>

                                                    <button
                                                        type="button"
                                                        disabled={isAllocatingThis || !selectedEvaluatorId}
                                                        onClick={() => handleAssignEvaluator(submission.id)}
                                                        className="nb-btn nb-btn-secondary shrink-0 px-3 py-1.5 text-xs"
                                                    >
                                                        <UserPlus className="size-3.5" />
                                                        {isAllocatingThis ? 'Alocando...' : 'Alocar'}
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}
            </section>

            <ApproveSubmissionModal
                key={`approve-${approvingSubmission?.id ?? 'none'}`}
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
                key={`reject-${rejectingSubmission?.id ?? 'none'}`}
                submission={rejectingSubmission}
                appealWindowHours={appealWindowHours}
                processing={rejectingSubmission !== null && processingId === rejectingSubmission.id}
                onClose={() => setRejectingSubmission(null)}
                onConfirm={handleConfirmReject}
            />

            <ResolveAppealModal
                key={`resolve-${resolvingAppealSubmission?.id ?? 'none'}`}
                submission={resolvingAppealSubmission}
                processing={resolvingAppealSubmission !== null && processingId === resolvingAppealSubmission.id}
                onClose={() => setResolvingAppealSubmission(null)}
                onResolve={handleResolveAppeal}
            />

            <RevertHomologationModal
                key={`revert-${revertingSubmission?.id ?? 'none'}`}
                submission={revertingSubmission}
                appealWindowHours={appealWindowHours}
                processing={revertingSubmission !== null && processingId === revertingSubmission.id}
                onClose={() => setRevertingSubmission(null)}
                onConfirm={handleConfirmRevert}
            />
        </>
    );
}
