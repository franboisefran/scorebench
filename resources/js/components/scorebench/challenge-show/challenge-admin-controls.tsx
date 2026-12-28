import {
    NEXT_STATUS_ACTIONS,
    getModalConfig,
    getStatusHint,
    type PendingAction,
} from '@/components/scorebench/challenge-show/admin-controls/action-modal-config';
import { DeleteClosedChallengeModal } from '@/components/scorebench/challenge-show/admin-controls/delete-closed-challenge-modal';
import { DraftReadinessChecklist } from '@/components/scorebench/challenge-show/admin-controls/draft-readiness-checklist';
import {
    EarlyCloseChallengeModal,
    type EarlyCloseSubmitPayload,
} from '@/components/scorebench/challenge-show/admin-controls/early-close-challenge-modal';
import { ConfirmActionModal } from '@/components/scorebench/confirm-action-modal';
import { formatDateTime } from '@/lib/scorebench';
import { type ChallengePermissions, type ChallengeStatus } from '@/types/scorebench';
import { router, usePage } from '@inertiajs/react';
import { Clock, Shuffle, SlidersHorizontal, Trash2 } from 'lucide-react';
import { useCallback, useState } from 'react';

interface ChallengeAdminControlsProps {
    slug: string;
    status: ChallengeStatus;
    evaluatorsCount: number;
    evaluatorsPerSubmission: number;
    pendingInvitationsCount: number;
    deletableAfter?: string | null;
    canDeleteNow?: boolean;
    deleteCooldownDays?: number;
    permissions: ChallengePermissions;
    onOpenBoardTab?: () => void;
    isBoardTabActive?: boolean;
    approvedSubmissionsCount?: number;
    pendingHomologationCount?: number;
    pendingAppealsCount?: number;
    assignmentsCount?: number;
}

export function ChallengeAdminControls({
    slug,
    status,
    evaluatorsCount,
    evaluatorsPerSubmission,
    pendingInvitationsCount,
    deletableAfter = null,
    canDeleteNow = false,
    deleteCooldownDays = 30,
    permissions,
    onOpenBoardTab,
    isBoardTabActive = false,
    approvedSubmissionsCount = 0,
    pendingHomologationCount = 0,
    pendingAppealsCount = 0,
    assignmentsCount = 0,
}: ChallengeAdminControlsProps) {
    const pageErrors = usePage<{ errors: Record<string, string> }>().props.errors ?? {};
    const [transitioning, setTransitioning] = useState(false);
    const [allocating, setAllocating] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
    const [earlyCloseOpen, setEarlyCloseOpen] = useState(false);
    const [deleteClosedOpen, setDeleteClosedOpen] = useState(false);

    const isProcessing = transitioning || allocating || deleting;

    const closeEarlyCloseModal = useCallback(() => setEarlyCloseOpen(false), []);
    const closeDeleteClosedModal = useCallback(() => setDeleteClosedOpen(false), []);

    const statusActions = NEXT_STATUS_ACTIONS[status];
    const hasPendingReview = pendingHomologationCount > 0 || pendingAppealsCount > 0;
    const expectedAssignments = approvedSubmissionsCount * evaluatorsPerSubmission;
    const needsAllocation = status === 'open' || hasPendingReview || assignmentsCount < expectedAssignments;
    const canTriggerAllocation = permissions.canAllocate && (status === 'open' || status === 'evaluating') && needsAllocation;
    const canAllocateNow = approvedSubmissionsCount > 0 && !hasPendingReview;
    const allocationDisabledReason = hasPendingReview
        ? 'Finalize as homologações e recursos pendentes antes de alocar a banca'
        : approvedSubmissionsCount === 0
          ? 'Homologue ao menos uma submissão para liberar a alocação da banca'
          : undefined;

    const showCloseSubmissionsButton = permissions.canUpdate && status === 'open' && hasPendingReview;

    const hasEnoughEvaluators = evaluatorsCount >= evaluatorsPerSubmission;
    const hasNoPendingInvitations = pendingInvitationsCount === 0;
    const canOpenDraft = hasEnoughEvaluators && hasNoPendingInvitations;

    const statusHint = getStatusHint({
        status,
        canOpenDraft,
        pendingInvitationsCount,
        hasPendingReview,
        approvedSubmissionsCount,
    });

    if (!permissions.canUpdate && !canTriggerAllocation && !permissions.canDelete) {
        return null;
    }

    function executeStatusTransition(targetStatus: ChallengeStatus): void {
        router.patch(
            `/challenges/${slug}/status`,
            { status: targetStatus },
            {
                preserveScroll: true,
                onStart: () => setTransitioning(true),
                onFinish: () => {
                    setTransitioning(false);
                    setPendingAction(null);
                },
            },
        );
    }

    function handleEarlyCloseSubmit({ confirmationSlug, closureReason, closureDocument }: EarlyCloseSubmitPayload): void {
        router.post(
            `/challenges/${slug}/status`,
            {
                _method: 'patch',
                status: 'closed',
                confirmation_slug: confirmationSlug,
                closure_reason: closureReason,
                closure_document: closureDocument,
            },
            {
                forceFormData: true,
                preserveScroll: true,
                onStart: () => setTransitioning(true),
                onSuccess: () => setEarlyCloseOpen(false),
                onFinish: () => setTransitioning(false),
            },
        );
    }

    function executeDeleteDraft(): void {
        router.delete(`/challenges/${slug}`, {
            onStart: () => setDeleting(true),
            onFinish: () => {
                setDeleting(false);
                setPendingAction(null);
            },
        });
    }

    function handleDeleteClosedConfirm(confirmationSlug: string): void {
        router.delete(`/challenges/${slug}`, {
            data: { confirmation_slug: confirmationSlug },
            onStart: () => setDeleting(true),
            onSuccess: () => setDeleteClosedOpen(false),
            onFinish: () => setDeleting(false),
        });
    }

    function executeAllocate(): void {
        router.post(
            `/challenges/${slug}/allocate`,
            {},
            {
                preserveScroll: true,
                onStart: () => setAllocating(true),
                onFinish: () => {
                    setAllocating(false);
                    setPendingAction(null);
                },
            },
        );
    }

    function handleAllocateClick(): void {
        if (!canAllocateNow) {
            return;
        }

        if (status === 'open') {
            setPendingAction({ type: 'allocate' });
            return;
        }

        executeAllocate();
    }

    function handleStatusActionClick(targetStatus: ChallengeStatus): void {
        if (status === 'open' && targetStatus === 'closed') {
            setEarlyCloseOpen(true);
            return;
        }

        setPendingAction({ type: 'status', targetStatus });
    }

    function handleConfirmPendingAction(): void {
        if (!pendingAction) {
            return;
        }

        if (pendingAction.type === 'delete-draft') {
            executeDeleteDraft();
            return;
        }

        if (pendingAction.type === 'allocate') {
            executeAllocate();
            return;
        }

        executeStatusTransition(pendingAction.targetStatus);
    }

    const modalConfig = pendingAction ? getModalConfig(pendingAction) : null;

    return (
        <>
            <section className="nb-card flex flex-col gap-4 p-5">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div className="space-y-1">
                        <div className="flex items-center gap-2">
                            <SlidersHorizontal className="size-4" />
                            <h2 className="text-sm font-black uppercase">Etapa do desafio</h2>
                        </div>
                        <p className="text-xs opacity-75">{statusHint}</p>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                        {canTriggerAllocation && (
                            <button
                                type="button"
                                disabled={isProcessing || !canAllocateNow}
                                title={allocationDisabledReason}
                                onClick={handleAllocateClick}
                                className="nb-btn nb-btn-primary text-xs disabled:opacity-50"
                            >
                                <Shuffle className="size-3.5" />
                                {allocating ? 'Alocando...' : status === 'open' ? 'Alocar e iniciar avaliação' : 'Alocar avaliadores'}
                            </button>
                        )}

                        {showCloseSubmissionsButton && (
                            <button
                                type="button"
                                disabled={isProcessing}
                                onClick={() => handleStatusActionClick('evaluating')}
                                className="nb-btn nb-btn-secondary text-xs"
                            >
                                Fechar submissões
                            </button>
                        )}

                        {permissions.canUpdate &&
                            statusActions.map((action) => {
                                const blockedByBoard = action.status === 'open' && !canOpenDraft;

                                return (
                                    <button
                                        key={action.status}
                                        type="button"
                                        disabled={isProcessing || blockedByBoard}
                                        onClick={() => handleStatusActionClick(action.status)}
                                        className={`nb-btn text-xs ${action.style}`}
                                    >
                                        {action.label}
                                    </button>
                                );
                            })}

                        {permissions.canDelete && status === 'draft' && (
                            <button
                                type="button"
                                disabled={isProcessing}
                                onClick={() => setPendingAction({ type: 'delete-draft' })}
                                className="nb-btn nb-btn-danger text-xs"
                            >
                                <Trash2 className="size-3.5" />
                                Excluir rascunho
                            </button>
                        )}

                        {permissions.canDelete && status === 'closed' && (
                            <button
                                type="button"
                                disabled={isProcessing || !canDeleteNow}
                                onClick={() => setDeleteClosedOpen(true)}
                                className="nb-btn nb-btn-danger text-xs"
                                title={
                                    canDeleteNow
                                        ? 'Arquivar e remover da listagem'
                                        : deletableAfter
                                          ? `Liberado a partir de ${formatDateTime(deletableAfter)}`
                                          : 'Aguardando período de retenção'
                                }
                            >
                                <Trash2 className="size-3.5" />
                                Excluir desafio
                            </button>
                        )}
                    </div>
                </div>

                {status === 'open' && permissions.canUpdate && (
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-black/15 pt-3 text-xs dark:border-white/15">
                        <span className="font-semibold opacity-70">Precisa cancelar este edital antes da avaliação?</span>
                        <button
                            type="button"
                            disabled={isProcessing}
                            onClick={() => handleStatusActionClick('closed')}
                            className="cursor-pointer font-extrabold text-rose-700 uppercase underline hover:text-rose-900 disabled:opacity-40 dark:text-rose-400 dark:hover:text-rose-300"
                        >
                            Encerrar antecipadamente
                        </button>
                    </div>
                )}

                {status === 'closed' && permissions.canDelete && (
                    <div className="flex items-start gap-2.5 border-t border-black/15 pt-3.5 text-xs dark:border-white/15">
                        <Clock className="mt-0.5 size-4 shrink-0 opacity-70" />
                        <p className="font-semibold opacity-80">
                            {canDeleteNow ? (
                                <>
                                    O prazo mínimo de retenção ({deleteCooldownDays} dias) já foi cumprido - a exclusão usa{' '}
                                    <strong>soft delete</strong> e mantém a validação pública dos certificados já emitidos funcionando normalmente
                                </>
                            ) : (
                                <>
                                    Por segurança e auditoria, desafios encerrados ficam protegidos por <strong>{deleteCooldownDays} dias</strong>
                                    {deletableAfter && (
                                        <>
                                            {' '}
                                            Exclusão liberada a partir de <strong>{formatDateTime(deletableAfter)}</strong>
                                        </>
                                    )}
                                </>
                            )}
                        </p>
                    </div>
                )}

                {status === 'draft' && (
                    <DraftReadinessChecklist
                        evaluatorsCount={evaluatorsCount}
                        evaluatorsPerSubmission={evaluatorsPerSubmission}
                        pendingInvitationsCount={pendingInvitationsCount}
                        hasEnoughEvaluators={hasEnoughEvaluators}
                        hasNoPendingInvitations={hasNoPendingInvitations}
                        canOpenDraft={canOpenDraft}
                        isBoardTabActive={isBoardTabActive}
                        onOpenBoardTab={onOpenBoardTab}
                    />
                )}

                {pageErrors.allocation && <div className="nb-card-muted bg-rose-200 p-3 text-sm font-bold text-black">{pageErrors.allocation}</div>}

                {pageErrors.status && <div className="nb-card-muted bg-rose-200 p-3 text-sm font-bold text-black">{pageErrors.status}</div>}

                {pageErrors.delete && <div className="nb-card-muted bg-rose-200 p-3 text-sm font-bold text-black">{pageErrors.delete}</div>}

                {pageErrors.confirmation_slug && (
                    <div className="nb-card-muted bg-rose-200 p-3 text-sm font-bold text-black">{pageErrors.confirmation_slug}</div>
                )}
            </section>

            {modalConfig && (
                <ConfirmActionModal
                    open={Boolean(pendingAction)}
                    processing={isProcessing}
                    kicker={modalConfig.kicker}
                    title={modalConfig.title}
                    description={modalConfig.description}
                    consequences={modalConfig.consequences}
                    confirmLabel={modalConfig.confirmLabel}
                    confirmStyle={modalConfig.confirmStyle}
                    tone={modalConfig.tone}
                    onClose={() => setPendingAction(null)}
                    onConfirm={handleConfirmPendingAction}
                />
            )}

            <EarlyCloseChallengeModal
                open={earlyCloseOpen}
                slug={slug}
                processing={isProcessing}
                transitioning={transitioning}
                closureReasonError={pageErrors.closure_reason}
                closureDocumentError={pageErrors.closure_document}
                onClose={closeEarlyCloseModal}
                onSubmit={handleEarlyCloseSubmit}
            />

            <DeleteClosedChallengeModal
                open={deleteClosedOpen}
                slug={slug}
                processing={isProcessing}
                deleting={deleting}
                onClose={closeDeleteClosedModal}
                onConfirm={handleDeleteClosedConfirm}
            />
        </>
    );
}
