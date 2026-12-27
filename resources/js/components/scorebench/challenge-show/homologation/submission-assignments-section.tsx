import { AssignmentStatusBadge } from '@/components/scorebench/status-badge';
import { type AdminSubmissionItem, type EvaluatorSummary } from '@/types/scorebench';
import { Link, router } from '@inertiajs/react';
import { ArrowLeftRight, Lock, Trash2, UserPlus, Users } from 'lucide-react';
import { useState } from 'react';

interface SubmissionAssignmentsSectionProps {
    challengeSlug: string;
    submission: AdminSubmissionItem;
    evaluators: EvaluatorSummary[];
    evaluatorsPerSubmission: number;
    canManage: boolean;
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

export function SubmissionAssignmentsSection({
    challengeSlug,
    submission,
    evaluators,
    evaluatorsPerSubmission,
    canManage,
}: SubmissionAssignmentsSectionProps) {
    const [selectedEvaluatorId, setSelectedEvaluatorId] = useState('');
    const [isAllocating, setIsAllocating] = useState(false);
    const [reassigningAssignmentId, setReassigningAssignmentId] = useState<number | null>(null);
    const [reassignTargetEvaluatorId, setReassignTargetEvaluatorId] = useState('');
    const [busyAssignmentId, setBusyAssignmentId] = useState<number | null>(null);

    const assignedIds = new Set(submission.assignments.map((item) => item.evaluator_id));
    const availableForSubmission = evaluators.filter((evaluator) => !assignedIds.has(evaluator.id));

    function handleAssignEvaluator(): void {
        if (!selectedEvaluatorId) {
            return;
        }

        router.post(
            `/challenges/${challengeSlug}/submissions/${submission.id}/assignments`,
            { evaluator_id: Number(selectedEvaluatorId) },
            {
                preserveScroll: true,
                onStart: () => setIsAllocating(true),
                onSuccess: () => setSelectedEvaluatorId(''),
                onFinish: () => setIsAllocating(false),
            },
        );
    }

    function handleConfirmReassign(assignmentId: number): void {
        if (!reassignTargetEvaluatorId) {
            return;
        }

        router.patch(
            `/challenges/${challengeSlug}/submissions/${submission.id}/assignments/${assignmentId}`,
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

    function handleRemoveAssignment(assignmentId: number): void {
        router.delete(`/challenges/${challengeSlug}/submissions/${submission.id}/assignments/${assignmentId}`, {
            preserveScroll: true,
            onStart: () => setBusyAssignmentId(assignmentId),
            onFinish: () => setBusyAssignmentId(null),
        });
    }

    return (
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
                                        <AssignmentStatusBadge status={assignment.status} label={assignment.status_label} />
                                        <span className="truncate text-xs font-black">{assignment.evaluator_name}</span>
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
                                                                    setReassignTargetEvaluatorId(String(availableForSubmission[0].id));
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
                                                            onClick={() => handleRemoveAssignment(assignment.id)}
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
                                            onClick={() => handleConfirmReassign(assignment.id)}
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
                        onChange={(e) => setSelectedEvaluatorId(e.target.value)}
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
                        disabled={isAllocating || !selectedEvaluatorId}
                        onClick={handleAssignEvaluator}
                        className="nb-btn nb-btn-secondary shrink-0 px-3 py-1.5 text-xs"
                    >
                        <UserPlus className="size-3.5" />
                        {isAllocating ? 'Alocando...' : 'Alocar'}
                    </button>
                </div>
            )}
        </div>
    );
}