import { AlertTriangle, CheckCheck } from 'lucide-react';
import { HomologationModalShell } from './homologation-modal-shell';

interface ApproveAllPendingModalProps {
    open: boolean;
    pendingCount: number;
    processing: boolean;
    onClose: () => void;
    onConfirm: () => void;
}

export function ApproveAllPendingModal({ open, pendingCount, processing, onClose, onConfirm }: ApproveAllPendingModalProps) {
    if (!open) {
        return null;
    }

    return (
        <HomologationModalShell
            kicker="SCOREBENCH // HOMOLOGAR EM LOTE"
            kickerIcon={<CheckCheck className="size-3.5" />}
            headerClassName="bg-emerald-200 text-neutral-950"
            kickerClassName=""
            maxWidthClass="max-w-md"
            scrollable={false}
            processing={processing}
            onClose={onClose}
        >
            <div className="flex flex-col gap-4 p-5">
                <p className="text-sm font-bold">
                    Homologar{' '}
                    <strong>
                        {pendingCount} {pendingCount === 1 ? 'submissão pendente' : 'submissões pendentes'}
                    </strong>
                    ?
                </p>

                <div className="flex items-start gap-2 rounded-md border-2 border-black bg-amber-100 p-3 text-xs font-semibold text-neutral-950">
                    <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                    <p>
                        Esta ação é <strong>definitiva</strong>: todas as entregas pendentes passarão para homologadas e não poderão mais ter o status
                        alterado
                    </p>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                    <button type="button" disabled={processing} onClick={onClose} className="nb-btn nb-btn-secondary text-xs">
                        Cancelar
                    </button>
                    <button type="button" disabled={processing} onClick={onConfirm} className="nb-btn nb-btn-primary text-xs">
                        <CheckCheck className="size-3.5" />
                        {processing ? 'Homologando...' : 'Confirmar homologação em lote'}
                    </button>
                </div>
            </div>
        </HomologationModalShell>
    );
}
