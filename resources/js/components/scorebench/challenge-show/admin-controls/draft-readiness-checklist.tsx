import { AlertTriangle, CheckCircle2 } from 'lucide-react';

interface DraftReadinessChecklistProps {
    evaluatorsCount: number;
    evaluatorsPerSubmission: number;
    pendingInvitationsCount: number;
    hasEnoughEvaluators: boolean;
    hasNoPendingInvitations: boolean;
    canOpenDraft: boolean;
    isBoardTabActive: boolean;
    onOpenBoardTab?: () => void;
}

export function DraftReadinessChecklist({
    evaluatorsCount,
    evaluatorsPerSubmission,
    pendingInvitationsCount,
    hasEnoughEvaluators,
    hasNoPendingInvitations,
    canOpenDraft,
    isBoardTabActive,
    onOpenBoardTab,
}: DraftReadinessChecklistProps) {
    return (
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
    );
}
