import { ConfirmActionModal } from '@/components/scorebench/confirm-action-modal';
import { formatDateTime, formatFileSize } from '@/lib/scorebench';
import { type ChallengePermissions, type ChallengeStatus } from '@/types/scorebench';
import { router, usePage } from '@inertiajs/react';
import { AlertTriangle, CheckCircle2, Clock, Paperclip, Shuffle, SlidersHorizontal, Trash2, Upload, X } from 'lucide-react';
import { type SubmitEvent, useEffect, useRef, useState } from 'react';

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

type PendingAction = { type: 'allocate' } | { type: 'status'; targetStatus: ChallengeStatus } | { type: 'delete-draft' };

interface ActionModalConfig {
    kicker: string;
    title: string;
    description: string;
    consequences: string[];
    confirmLabel: string;
    confirmStyle: 'nb-btn-primary' | 'nb-btn-info' | 'nb-btn-danger';
    tone: 'amber' | 'sky' | 'rose';
}

const NEXT_STATUS_ACTIONS: Record<ChallengeStatus, Array<{ status: ChallengeStatus; label: string; style: string }>> = {
    draft: [{ status: 'open', label: 'Abrir para submissões', style: 'nb-btn-primary' }],
    open: [],
    evaluating: [{ status: 'closed', label: 'Encerrar desafio', style: 'nb-btn-danger' }],
    closed: [],
};

const STATUS_HINTS: Record<ChallengeStatus, string> = {
    draft: 'Em rascunho até a formação da banca — aguarde a resposta dos convites para publicar o desafio',
    open: 'Recebendo submissões — homologue as entregas para liberar a alocação da banca',
    evaluating: 'Submissões encerradas — a banca confirmada já pode lançar notas nas alocações criadas',
    closed: 'Ciclo concluído — o ranking final e os certificados estão consolidados',
};

function getModalConfig(action: PendingAction): ActionModalConfig {
    if (action.type === 'delete-draft') {
        return {
            kicker: 'SCOREBENCH // EXCLUIR RASCUNHO',
            title: 'Excluir este rascunho permanentemente?',
            description: 'Como o desafio ainda não foi publicado, todos os dados e convites pendentes deste rascunho serão removidos',
            consequences: [
                'Critérios, fórmula, convites enviados e eventual anexo de especificação serão apagados',
                'Esta ação não pode ser desfeita',
            ],
            confirmLabel: 'Excluir rascunho',
            confirmStyle: 'nb-btn-danger',
            tone: 'rose',
        };
    }

    if (action.type === 'allocate') {
        return {
            kicker: 'SCOREBENCH // ALOCAR E INICIAR AVALIAÇÃO',
            title: 'Alocar avaliadores encerrará as submissões',
            description: 'Ao distribuir as entregas homologadas para a banca agora, o desafio avançará automaticamente para a fase de avaliação',
            consequences: [
                'Novos candidatos não poderão mais enviar submissões',
                'As entregas homologadas serão distribuídas entre os avaliadores confirmados',
                'A banca já poderá acessar as alocações e lançar notas',
            ],
            confirmLabel: 'Alocar e iniciar avaliação',
            confirmStyle: 'nb-btn-primary',
            tone: 'amber',
        };
    }

    if (action.targetStatus === 'open') {
        return {
            kicker: 'SCOREBENCH // PUBLICAR DESAFIO',
            title: 'Abrir desafio para submissões?',
            description: 'A banca está formada e o desafio ficará visível para os candidatos enviarem suas entregas imediatamente',
            consequences: [
                'Critérios, fórmula, nota de corte e avaliação cega ficarão travados após a abertura',
                'Você ainda poderá editar descrição, prazos e material de apoio',
            ],
            confirmLabel: 'Publicar desafio',
            confirmStyle: 'nb-btn-primary',
            tone: 'amber',
        };
    }

    if (action.targetStatus === 'evaluating') {
        return {
            kicker: 'SCOREBENCH // FECHAR SUBMISSÕES',
            title: 'Fechar recebimento de novas submissões?',
            description: 'O envio de novas entregas será bloqueado para você concluir a homologação e distribuir as entregas à banca',
            consequences: [
                'Nenhum candidato poderá enviar novas submissões',
                'Você poderá finalizar homologações e recursos pendentes antes de alocar os avaliadores',
            ],
            confirmLabel: 'Fechar submissões',
            confirmStyle: 'nb-btn-primary',
            tone: 'amber',
        };
    }

    return {
        kicker: 'SCOREBENCH // ENCERRAR DESAFIO',
        title: 'Encerrar desafio definitivamente?',
        description: 'Esta ação conclui o ciclo do desafio e consolida o ranking final com as notas lançadas até o momento',
        consequences: ['O desafio não poderá mais ser editado nem reaberto', 'Submissões e novas avaliações ficarão permanentemente bloqueadas'],
        confirmLabel: 'Encerrar definitivamente',
        confirmStyle: 'nb-btn-danger',
        tone: 'rose',
    };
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

    // Modal estilo GitHub para encerramento antecipado (open -> closed)
    const [earlyCloseOpen, setEarlyCloseOpen] = useState(false);
    const [earlyCloseSlug, setEarlyCloseSlug] = useState('');
    const [closureReason, setClosureReason] = useState('');
    const [closureDocument, setClosureDocument] = useState<File | null>(null);
    const closureFileInputRef = useRef<HTMLInputElement>(null);

    // Modal estilo GitHub para exclusão (soft delete) de desafio encerrado
    const [deleteClosedOpen, setDeleteClosedOpen] = useState(false);
    const [deleteClosedSlug, setDeleteClosedSlug] = useState('');

    const isProcessing = transitioning || allocating || deleting;

    useEffect(() => {
        if (!earlyCloseOpen && !deleteClosedOpen) {
            return;
        }

        function handleKeyDown(event: KeyboardEvent): void {
            if (event.key === 'Escape' && !isProcessing) {
                setEarlyCloseOpen(false);
                setDeleteClosedOpen(false);
            }
        }

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [earlyCloseOpen, deleteClosedOpen, isProcessing]);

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

    const statusHint =
        status === 'draft'
            ? canOpenDraft
                ? 'Banca mínima confirmada e sem convites pendentes — o desafio já pode ser aberto para submissões'
                : pendingInvitationsCount > 0
                  ? 'Aguardando a resposta dos convites pendentes na seção abaixo para liberar a publicação'
                  : 'Envie convites na seção abaixo até atingir o mínimo de avaliadores confirmados para publicar o desafio'
            : status === 'open'
              ? hasPendingReview
                  ? 'Há entregas ou recursos pendentes de conferência — finalize a homologação para liberar a alocação da banca'
                  : approvedSubmissionsCount === 0
                    ? 'Recebendo submissões — aguarde e homologue ao menos uma entrega para distribuir à banca'
                    : 'Todas as entregas estão homologadas — clique em "Alocar e iniciar avaliação" para iniciar a correção'
              : STATUS_HINTS[status];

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

    function handleEarlyCloseSubmit(event: SubmitEvent<HTMLFormElement>): void {
        event.preventDefault();

        if (earlyCloseSlug.trim() !== slug) {
            return;
        }

        router.post(
            `/challenges/${slug}/status`,
            {
                _method: 'patch',
                status: 'closed',
                confirmation_slug: earlyCloseSlug.trim(),
                closure_reason: closureReason.trim() !== '' ? closureReason.trim() : null,
                closure_document: closureDocument,
            },
            {
                forceFormData: true,
                preserveScroll: true,
                onStart: () => setTransitioning(true),
                onSuccess: () => {
                    setEarlyCloseOpen(false);
                    setEarlyCloseSlug('');
                    setClosureReason('');
                    setClosureDocument(null);
                },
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

    function handleDeleteClosedSubmit(event: SubmitEvent<HTMLFormElement>): void {
        event.preventDefault();

        if (deleteClosedSlug.trim() !== slug) {
            return;
        }

        router.delete(`/challenges/${slug}`, {
            data: { confirmation_slug: deleteClosedSlug.trim() },
            onStart: () => setDeleting(true),
            onSuccess: () => {
                setDeleteClosedOpen(false);
                setDeleteClosedSlug('');
            },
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
            setEarlyCloseSlug('');
            setClosureReason('');
            setClosureDocument(null);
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
                                onClick={() => {
                                    setDeleteClosedSlug('');
                                    setDeleteClosedOpen(true);
                                }}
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
                    <div className="flex flex-col gap-2.5 border-t border-black/15 pt-3.5 dark:border-white/15">
                        <div className="grid gap-2.5 sm:grid-cols-2">
                            <div
                                className={`nb-card-muted flex items-center gap-2.5 px-3.5 py-2.5 text-xs font-bold ${
                                    hasEnoughEvaluators ? 'bg-emerald-100 text-neutral-950' : 'bg-amber-100 text-neutral-950'
                                }`}
                            >
                                {hasEnoughEvaluators ? (
                                    <CheckCircle2 className="size-4 shrink-0 text-emerald-700" />
                                ) : (
                                    <AlertTriangle className="size-4 shrink-0 text-amber-700" />
                                )}
                                <span>
                                    Banca confirmada: <strong>{evaluatorsCount}</strong> / {evaluatorsPerSubmission} mínimo(s)
                                </span>
                            </div>

                            <div
                                className={`nb-card-muted flex items-center gap-2.5 px-3.5 py-2.5 text-xs font-bold ${
                                    hasNoPendingInvitations ? 'bg-emerald-100 text-neutral-950' : 'bg-amber-100 text-neutral-950'
                                }`}
                            >
                                {hasNoPendingInvitations ? (
                                    <CheckCircle2 className="size-4 shrink-0 text-emerald-700" />
                                ) : (
                                    <AlertTriangle className="size-4 shrink-0 text-amber-700" />
                                )}
                                <span>
                                    {hasNoPendingInvitations
                                        ? 'Nenhum convite pendente aguardando resposta'
                                        : `${pendingInvitationsCount} convite(s) pendente(s) aguardando resposta`}
                                </span>
                            </div>
                        </div>

                        {!canOpenDraft && !isBoardTabActive && onOpenBoardTab && (
                            <div className="flex justify-end">
                                <button
                                    type="button"
                                    onClick={onOpenBoardTab}
                                    className="cursor-pointer text-xs font-extrabold uppercase underline opacity-80 hover:opacity-100"
                                >
                                    Gerenciar banca e convites →
                                </button>
                            </div>
                        )}
                    </div>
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

            {/* Modal de confirmação estilo GitHub: encerramento antecipado (open -> closed) */}
            {earlyCloseOpen && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="early-close-modal-title"
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
                    onClick={(event) => {
                        if (event.target === event.currentTarget && !isProcessing) {
                            setEarlyCloseOpen(false);
                        }
                    }}
                >
                    <div className="nb-card max-h-[90vh] w-full max-w-lg overflow-y-auto p-0">
                        <div className="nb-topbar bg-rose-200 text-neutral-950">
                            <span className="font-mono text-[11px] font-black tracking-widest uppercase">SCOREBENCH // ENCERRAMENTO ANTECIPADO</span>
                            <button
                                type="button"
                                disabled={isProcessing}
                                onClick={() => setEarlyCloseOpen(false)}
                                aria-label="Fechar"
                                className="cursor-pointer rounded-xs p-0.5 opacity-75 hover:opacity-100 disabled:opacity-40"
                            >
                                <X className="size-4" />
                            </button>
                        </div>

                        <form onSubmit={handleEarlyCloseSubmit} className="flex flex-col gap-4 p-5">
                            <div className="flex items-start gap-3">
                                <div className="flex size-10 shrink-0 items-center justify-center rounded-md border-2 border-black bg-rose-200 text-neutral-950 shadow-[2px_2px_0_0_#000]">
                                    <AlertTriangle className="size-5" />
                                </div>
                                <div className="space-y-1">
                                    <h3 id="early-close-modal-title" className="text-lg leading-tight font-black">
                                        Encerrar desafio aberto antecipadamente?
                                    </h3>
                                    <p className="text-xs leading-relaxed opacity-80">
                                        Desafios abertos não podem ser excluídos diretamente - esta ação muda o status para <strong>Encerrado</strong>
                                        , bloqueia novas submissões e registra a justificativa no histórico do desafio
                                    </p>
                                </div>
                            </div>

                            <div className="flex flex-col gap-1.5">
                                <label htmlFor="closure-reason" className="text-xs font-extrabold uppercase">
                                    Justificativa do encerramento <span className="font-semibold normal-case opacity-60">(opcional)</span>
                                </label>
                                <textarea
                                    id="closure-reason"
                                    rows={3}
                                    maxLength={2000}
                                    className="nb-input"
                                    value={closureReason}
                                    onChange={(e) => setClosureReason(e.target.value)}
                                    placeholder="Explique o motivo do encerramento antecipado (ex.: cancelamento do processo seletivo ou retificação de edital)"
                                />
                                {pageErrors.closure_reason && <p className="text-xs font-bold text-rose-600">{pageErrors.closure_reason}</p>}
                            </div>

                            <div className="flex flex-col gap-1.5">
                                <label htmlFor="closure-document" className="text-xs font-extrabold uppercase">
                                    Documento comprobatório <span className="font-semibold normal-case opacity-60">(.pdf até 10 MB, opcional)</span>
                                </label>

                                {closureDocument ? (
                                    <div className="nb-card-muted flex items-center justify-between gap-2 px-3 py-2">
                                        <div className="flex min-w-0 items-center gap-2">
                                            <Paperclip className="size-3.5 shrink-0" />
                                            <div className="min-w-0">
                                                <p className="truncate text-xs font-bold">{closureDocument.name}</p>
                                                <p className="font-mono text-[10px] opacity-70">{formatFileSize(closureDocument.size)}</p>
                                            </div>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setClosureDocument(null);
                                                if (closureFileInputRef.current) {
                                                    closureFileInputRef.current.value = '';
                                                }
                                            }}
                                            className="nb-btn nb-btn-danger px-2 py-1 text-[11px]"
                                        >
                                            <Trash2 className="size-3" />
                                        </button>
                                    </div>
                                ) : (
                                    <label
                                        htmlFor="closure-document"
                                        className="flex cursor-pointer items-center justify-center gap-2 rounded-md border-2 border-dashed border-black/35 bg-[#faf7f0] px-3 py-3 text-xs font-bold transition-colors hover:border-black dark:border-neutral-600 dark:bg-neutral-900"
                                    >
                                        <Upload className="size-4 opacity-75" />
                                        Anexar parecer, ata ou ofício em PDF
                                    </label>
                                )}

                                <input
                                    ref={closureFileInputRef}
                                    id="closure-document"
                                    type="file"
                                    accept=".pdf,application/pdf"
                                    className="hidden"
                                    onChange={(e) => setClosureDocument(e.target.files?.[0] ?? null)}
                                />
                                {pageErrors.closure_document && <p className="text-xs font-bold text-rose-600">{pageErrors.closure_document}</p>}
                            </div>

                            <div className="flex flex-col gap-1.5 border-t border-black/15 pt-3 dark:border-white/15">
                                <label htmlFor="early-close-slug" className="text-xs font-bold">
                                    Para confirmar, digite <code className="nb-code">{slug}</code> abaixo:
                                </label>
                                <input
                                    id="early-close-slug"
                                    type="text"
                                    autoComplete="off"
                                    className="nb-input font-mono text-xs"
                                    value={earlyCloseSlug}
                                    onChange={(e) => setEarlyCloseSlug(e.target.value)}
                                    placeholder={slug}
                                    required
                                />
                            </div>

                            <div className="flex items-center justify-end gap-2 pt-1">
                                <button
                                    type="button"
                                    disabled={isProcessing}
                                    onClick={() => setEarlyCloseOpen(false)}
                                    className="nb-btn nb-btn-secondary text-xs"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    disabled={isProcessing || earlyCloseSlug.trim() !== slug}
                                    className="nb-btn nb-btn-danger text-xs"
                                >
                                    {transitioning ? 'Encerrando...' : 'Confirmar encerramento'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Modal de confirmação estilo GitHub: exclusão (soft delete) de desafio encerrado */}
            {deleteClosedOpen && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="delete-closed-modal-title"
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
                    onClick={(event) => {
                        if (event.target === event.currentTarget && !isProcessing) {
                            setDeleteClosedOpen(false);
                        }
                    }}
                >
                    <div className="nb-card w-full max-w-lg overflow-hidden p-0">
                        <div className="nb-topbar bg-rose-200 text-neutral-950">
                            <span className="font-mono text-[11px] font-black tracking-widest uppercase">SCOREBENCH // EXCLUIR DESAFIO</span>
                            <button
                                type="button"
                                disabled={isProcessing}
                                onClick={() => setDeleteClosedOpen(false)}
                                aria-label="Fechar"
                                className="cursor-pointer rounded-xs p-0.5 opacity-75 hover:opacity-100 disabled:opacity-40"
                            >
                                <X className="size-4" />
                            </button>
                        </div>

                        <form onSubmit={handleDeleteClosedSubmit} className="flex flex-col gap-4 p-5">
                            <div className="flex items-start gap-3">
                                <div className="flex size-10 shrink-0 items-center justify-center rounded-md border-2 border-black bg-rose-200 text-neutral-950 shadow-[2px_2px_0_0_#000]">
                                    <Trash2 className="size-5" />
                                </div>
                                <div className="space-y-1">
                                    <h3 id="delete-closed-modal-title" className="text-lg leading-tight font-black">
                                        Excluir desafio encerrado?
                                    </h3>
                                    <p className="text-xs leading-relaxed opacity-80">
                                        O desafio será removido das listagens do painel via <strong>soft delete</strong> - o registro de auditoria e a
                                        validação pública dos certificados emitidos continuarão preservados
                                    </p>
                                </div>
                            </div>

                            <div className="flex flex-col gap-1.5 border-t border-black/15 pt-3 dark:border-white/15">
                                <label htmlFor="delete-closed-slug" className="text-xs font-bold">
                                    Para confirmar, digite <code className="nb-code">{slug}</code> abaixo:
                                </label>
                                <input
                                    id="delete-closed-slug"
                                    type="text"
                                    autoComplete="off"
                                    className="nb-input font-mono text-xs"
                                    value={deleteClosedSlug}
                                    onChange={(e) => setDeleteClosedSlug(e.target.value)}
                                    placeholder={slug}
                                    required
                                />
                            </div>

                            <div className="flex items-center justify-end gap-2 pt-1">
                                <button
                                    type="button"
                                    disabled={isProcessing}
                                    onClick={() => setDeleteClosedOpen(false)}
                                    className="nb-btn nb-btn-secondary text-xs"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    disabled={isProcessing || deleteClosedSlug.trim() !== slug}
                                    className="nb-btn nb-btn-danger text-xs"
                                >
                                    {deleting ? 'Excluindo...' : 'Confirmar exclusão'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </>
    );
}
