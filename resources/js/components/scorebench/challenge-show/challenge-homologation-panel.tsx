import { AssignmentStatusBadge, HomologationStatusBadge } from '@/components/scorebench/status-badge';
import { formatDateTime } from '@/lib/scorebench';
import {
    type AdminSubmissionItem,
    type ChallengeStatus,
    type EvaluatorSummary,
    type HomologationCounts,
    type HomologationStatus,
} from '@/types/scorebench';
import { Link, router, usePage } from '@inertiajs/react';
import { ArrowLeftRight, Check, CheckCheck, ExternalLink, FileDown, Lock, ShieldCheck, Trash2, UserPlus, Users, X } from 'lucide-react';
import { useState } from 'react';

interface ChallengeHomologationPanelProps {
    challengeSlug: string;
    challengeStatus: ChallengeStatus;
    submissions: AdminSubmissionItem[];
    counts: HomologationCounts;
    evaluators: EvaluatorSummary[];
    evaluatorsPerSubmission: number;
}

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
}: ChallengeHomologationPanelProps) {
    const pageErrors = usePage<{ errors: Record<string, string> }>().props.errors ?? {};
    const [filter, setFilter] = useState<'all' | HomologationStatus>('all');
    const [processingId, setProcessingId] = useState<number | null>(null);
    const [approvingAll, setApprovingAll] = useState(false);
    const [rejectingId, setRejectingId] = useState<number | null>(null);
    const [rejectNotes, setRejectNotes] = useState('');

    // Controle de alocação manual por submissão
    const [selectedEvaluatorBySubmission, setSelectedEvaluatorBySubmission] = useState<Record<number, string>>({});
    const [allocatingSubmissionId, setAllocatingSubmissionId] = useState<number | null>(null);
    const [reassigningAssignmentId, setReassigningAssignmentId] = useState<number | null>(null);
    const [reassignTargetEvaluatorId, setReassignTargetEvaluatorId] = useState('');
    const [busyAssignmentId, setBusyAssignmentId] = useState<number | null>(null);

    const canManage = challengeStatus === 'open' || challengeStatus === 'evaluating';
    const filtered = filter === 'all' ? submissions : submissions.filter((item) => item.homologation_status === filter);

    function handleUpdateStatus(submissionId: number, status: HomologationStatus, notes?: string): void {
        router.patch(
            `/challenges/${challengeSlug}/submissions/${submissionId}/homologation`,
            { status, notes: notes ?? null },
            {
                preserveScroll: true,
                onStart: () => setProcessingId(submissionId),
                onSuccess: () => {
                    setRejectingId(null);
                    setRejectNotes('');
                },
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
        <section className="nb-card flex flex-col gap-4 p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                    <div className="flex items-center gap-2">
                        <ShieldCheck className="size-4" />
                        <h2 className="text-base font-black uppercase">Submissões, homologação e alocação</h2>
                    </div>
                    <p className="text-xs opacity-75">
                        Homologue as entregas válidas e gerencie os avaliadores alocados em cada submissão (você também pode trocar pendentes ou
                        adicionar um avaliador extra para desempate)
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    {canManage && counts.pending > 0 && (
                        <button type="button" disabled={approvingAll} onClick={handleApproveAll} className="nb-btn nb-btn-primary text-xs">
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
                        const isRejecting = rejectingId === submission.id;
                        const lockedByEvaluation = submission.has_completed_evaluations;
                        const assignedIds = new Set(submission.assignments.map((item) => item.evaluator_id));
                        const availableForSubmission = evaluators.filter((evaluator) => !assignedIds.has(evaluator.id));
                        const selectedEvaluatorId = selectedEvaluatorBySubmission[submission.id] ?? '';
                        const isAllocatingThis = allocatingSubmissionId === submission.id;

                        return (
                            <div key={submission.id} className="nb-card-muted flex flex-col gap-3 p-4">
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div className="min-w-0 space-y-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <HomologationStatusBadge
                                                status={submission.homologation_status}
                                                label={submission.homologation_status_label}
                                            />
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
                                        </div>

                                        <p className="text-xs font-semibold opacity-80">
                                            {submission.candidate_name} ({submission.candidate_email}) • Enviada em{' '}
                                            {formatDateTime(submission.submitted_at)}
                                        </p>

                                        {submission.homologation_notes && (
                                            <p className="rounded-xs border border-black/20 bg-rose-100 px-2.5 py-1 text-xs font-semibold text-neutral-950">
                                                Motivo: {submission.homologation_notes}
                                            </p>
                                        )}
                                    </div>

                                    {canManage && !lockedByEvaluation && !isRejecting && (
                                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                                            {submission.homologation_status !== 'approved' && (
                                                <button
                                                    type="button"
                                                    disabled={isBusy}
                                                    onClick={() => handleUpdateStatus(submission.id, 'approved')}
                                                    className="nb-btn nb-btn-primary px-2.5 py-1 text-xs"
                                                >
                                                    <Check className="size-3.5" />
                                                    Homologar
                                                </button>
                                            )}

                                            {submission.homologation_status !== 'rejected' && (
                                                <button
                                                    type="button"
                                                    disabled={isBusy}
                                                    onClick={() => {
                                                        setRejectingId(submission.id);
                                                        setRejectNotes(submission.homologation_notes ?? '');
                                                    }}
                                                    className="nb-btn nb-btn-danger px-2.5 py-1 text-xs"
                                                >
                                                    <X className="size-3.5" />
                                                    Indeferir
                                                </button>
                                            )}
                                        </div>
                                    )}
                                </div>

                                {isRejecting && (
                                    <div className="flex flex-col gap-2 border-t border-black/15 pt-3 dark:border-white/15">
                                        <label htmlFor={`reject-notes-${submission.id}`} className="text-xs font-extrabold uppercase">
                                            Justificativa do indeferimento <span className="text-rose-600">*</span>
                                        </label>
                                        <textarea
                                            id={`reject-notes-${submission.id}`}
                                            rows={2}
                                            className="nb-input"
                                            value={rejectNotes}
                                            onChange={(e) => setRejectNotes(e.target.value)}
                                            placeholder="Ex.: Repositório inacessível ou arquivo corrompido fora do edital"
                                            required
                                        />
                                        <div className="flex flex-wrap items-center gap-2">
                                            <button
                                                type="button"
                                                disabled={isBusy || rejectNotes.trim() === ''}
                                                onClick={() => handleUpdateStatus(submission.id, 'rejected', rejectNotes)}
                                                className="nb-btn nb-btn-danger px-3 py-1 text-xs"
                                            >
                                                Confirmar indeferimento
                                            </button>
                                            <button
                                                type="button"
                                                disabled={isBusy}
                                                onClick={() => setRejectingId(null)}
                                                className="nb-btn nb-btn-secondary px-3 py-1 text-xs"
                                            >
                                                Cancelar
                                            </button>
                                        </div>
                                    </div>
                                )}

                                {/* Alocação manual de avaliadores (submissões homologadas) */}
                                {submission.homologation_status === 'approved' && (
                                    <div className="flex flex-col gap-2.5 border-t border-black/15 pt-3 dark:border-white/15">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase opacity-75">
                                                <Users className="size-3.5" />
                                                Banca alocada ({submission.assignments.length}/{evaluatorsPerSubmission})
                                            </span>

                                            {submission.assignments.length > evaluatorsPerSubmission && (
                                                <span className="font-mono text-[10px] font-bold uppercase opacity-65">Inclui avaliador extra</span>
                                            )}
                                        </div>

                                        {submission.assignments.length === 0 ? (
                                            <p className="text-xs opacity-65">
                                                Nenhum avaliador alocado ainda — selecione abaixo ou use o botão “Alocar avaliadores” no topo.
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
                                                                    <span className="truncate text-xs font-black">{assignment.evaluator_name}</span>
                                                                    <span className="hidden truncate font-mono text-[11px] opacity-65 sm:inline">
                                                                        ({assignment.evaluator_email})
                                                                    </span>
                                                                </div>

                                                                <div className="flex shrink-0 items-center gap-2">
                                                                    {isCompleted ? (
                                                                        <Link
                                                                            href={`/evaluations/${assignment.id}`}
                                                                            className="inline-flex items-center gap-1.5 font-mono text-xs font-black underline"
                                                                            title="Avaliação concluída e travada"
                                                                        >
                                                                            <Lock className="size-3 opacity-65" />
                                                                            Nota: {formatScore(assignment.computed_score)}
                                                                        </Link>
                                                                    ) : (
                                                                        <>
                                                                            <Link
                                                                                href={`/evaluations/${assignment.id}`}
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
    );
}
