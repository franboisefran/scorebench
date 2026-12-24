import { ConfirmActionModal } from '@/components/scorebench/confirm-action-modal';
import { type ChallengePermissions, type ChallengeStatus } from '@/types/scorebench';
import { router, usePage } from '@inertiajs/react';
import { AlertTriangle, CheckCircle2, Shuffle, SlidersHorizontal } from 'lucide-react';
import { useState } from 'react';

interface ChallengeAdminControlsProps {
    slug: string;
    status: ChallengeStatus;
    evaluatorsCount: number;
    evaluatorsPerSubmission: number;
    pendingInvitationsCount: number;
    permissions: ChallengePermissions;
    onOpenBoardTab?: () => void;
    isBoardTabActive?: boolean;
}

type PendingAction = { type: 'allocate' } | { type: 'status'; targetStatus: ChallengeStatus };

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
    open: [
        { status: 'evaluating', label: 'Iniciar avaliação', style: 'nb-btn-secondary' },
        { status: 'closed', label: 'Encerrar desafio', style: 'nb-btn-danger' },
    ],
    evaluating: [{ status: 'closed', label: 'Encerrar desafio', style: 'nb-btn-danger' }],
    closed: [],
};

const STATUS_HINTS: Record<ChallengeStatus, string> = {
    draft: 'Em rascunho até a formação da banca - aguarde a resposta dos convites para publicar o desafio.',
    open: 'Recebendo submissões (homologue as entregas e clique em Alocar avaliadores para iniciar a correção)',
    evaluating: 'Submissões encerradas - a banca confirmada já pode lançar notas nas alocações criadas',
    closed: 'Ciclo concluído - o ranking final e os certificados estão consolidados',
};

function getModalConfig(action: PendingAction): ActionModalConfig {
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
            kicker: 'SCOREBENCH // INICIAR AVALIAÇÃO',
            title: 'Encerrar submissões e iniciar avaliação?',
            description: 'O recebimento de novas entregas será fechado para dar início à correção pela banca avaliadora',
            consequences: [
                'Nenhum candidato poderá enviar novas submissões',
                'Você poderá homologar e alocar avaliadores para as entregas já recebidas',
            ],
            confirmLabel: 'Confirmar início da avaliação',
            confirmStyle: 'nb-btn-primary',
            tone: 'amber',
        };
    }

    return {
        kicker: 'SCOREBENCH // ENCERRAR DESAFIO',
        title: 'Encerrar desafio definitivamente?',
        description: 'Esta ação conclui o ciclo do desafio e consolida o ranking final com as notas lançadas até o momento',
        consequences: ['O desafio não poderá mais ser editado nem reaberto.', 'Submissões e novas avaliações ficarão permanentemente bloqueadas'],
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
    permissions,
    onOpenBoardTab,
    isBoardTabActive = false,
}: ChallengeAdminControlsProps) {
    const pageErrors = usePage<{ errors: Record<string, string> }>().props.errors ?? {};
    const [transitioning, setTransitioning] = useState(false);
    const [allocating, setAllocating] = useState(false);
    const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);

    const statusActions = NEXT_STATUS_ACTIONS[status];
    const canTriggerAllocation = permissions.canAllocate && (status === 'open' || status === 'evaluating');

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
            : STATUS_HINTS[status];

    if (!permissions.canUpdate && !canTriggerAllocation) {
        return null;
    }

    if (status === 'closed') {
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
        if (status === 'open') {
            setPendingAction({ type: 'allocate' });
            return;
        }

        executeAllocate();
    }

    function handleConfirmPendingAction(): void {
        if (!pendingAction) {
            return;
        }

        if (pendingAction.type === 'allocate') {
            executeAllocate();
            return;
        }

        executeStatusTransition(pendingAction.targetStatus);
    }

    const modalConfig = pendingAction ? getModalConfig(pendingAction) : null;
    const isProcessing = transitioning || allocating;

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
                            <button type="button" disabled={isProcessing} onClick={handleAllocateClick} className="nb-btn nb-btn-primary text-xs">
                                <Shuffle className="size-3.5" />
                                {allocating ? 'Alocando...' : 'Alocar avaliadores'}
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
                                        onClick={() => setPendingAction({ type: 'status', targetStatus: action.status })}
                                        className={`nb-btn text-xs ${action.style}`}
                                    >
                                        {action.label}
                                    </button>
                                );
                            })}
                    </div>
                </div>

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
        </>
    );
}
