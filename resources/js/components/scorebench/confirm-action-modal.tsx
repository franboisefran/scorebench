import { AlertTriangle, X } from 'lucide-react';
import { useEffect } from 'react';

type ModalTone = 'amber' | 'sky' | 'rose';
type ConfirmButtonStyle = 'nb-btn-primary' | 'nb-btn-info' | 'nb-btn-danger';

interface ConfirmActionModalProps {
    open: boolean;
    processing: boolean;
    kicker?: string;
    title: string;
    description: string;
    consequences?: string[];
    confirmLabel: string;
    confirmStyle?: ConfirmButtonStyle;
    tone?: ModalTone;
    onClose: () => void;
    onConfirm: () => void;
}

const TONE_CLASSES: Record<ModalTone, string> = {
    amber: 'bg-amber-200',
    sky: 'bg-sky-200',
    rose: 'bg-rose-200',
};

export function ConfirmActionModal({
    open,
    processing,
    kicker = 'SCOREBENCH // CONFIRMAR AÇÃO',
    title,
    description,
    consequences = [],
    confirmLabel,
    confirmStyle = 'nb-btn-primary',
    tone = 'amber',
    onClose,
    onConfirm,
}: ConfirmActionModalProps) {
    useEffect(() => {
        if (!open) {
            return;
        }

        function handleKeyDown(event: KeyboardEvent): void {
            if (event.key === 'Escape' && !processing) {
                onClose();
            }
        }

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [open, processing, onClose]);

    if (!open) {
        return null;
    }

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-action-title"
            onClick={() => {
                if (!processing) {
                    onClose();
                }
            }}
        >
            <div className="nb-card w-full max-w-lg overflow-hidden p-0" onClick={(event) => event.stopPropagation()}>
                <div className="flex items-center justify-between gap-2 border-b-2 border-black bg-[#fbf8f2] px-5 py-2.5 dark:border-neutral-700 dark:bg-neutral-900">
                    <span className="font-mono text-[11px] font-black tracking-widest uppercase opacity-75">
                        {kicker}
                    </span>
                    <button
                        type="button"
                        disabled={processing}
                        onClick={onClose}
                        aria-label="Fechar modal"
                        className="rounded-sm p-1 opacity-70 transition-opacity hover:opacity-100 disabled:opacity-40"
                    >
                        <X className="size-4" />
                    </button>
                </div>

                <div className="flex flex-col gap-4 p-5">
                    <div
                        className={`flex items-start gap-3 rounded-md border-2 border-black p-3.5 text-neutral-950 ${TONE_CLASSES[tone]}`}
                    >
                        <AlertTriangle className="mt-0.5 size-5 shrink-0" />
                        <div className="space-y-1">
                            <h2 id="confirm-action-title" className="text-sm font-black uppercase">
                                {title}
                            </h2>
                            <p className="text-xs font-semibold leading-relaxed">{description}</p>
                        </div>
                    </div>

                    {consequences.length > 0 && (
                        <ul className="nb-card-muted flex flex-col gap-1.5 p-4 text-xs font-semibold">
                            {consequences.map((item) => (
                                <li key={item} className="flex items-start gap-2">
                                    <span className="mt-0.5 font-mono font-black">•</span>
                                    <span>{item}</span>
                                </li>
                            ))}
                        </ul>
                    )}

                    <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
                        <button
                            type="button"
                            disabled={processing}
                            onClick={onClose}
                            className="nb-btn nb-btn-secondary"
                        >
                            Cancelar
                        </button>
                        <button
                            type="button"
                            disabled={processing}
                            onClick={onConfirm}
                            className={`nb-btn ${confirmStyle}`}
                        >
                            {processing ? 'Processando...' : confirmLabel}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}