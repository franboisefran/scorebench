import { type CriterionItem } from '@/types/scorebench';
import { AlertTriangle, Send, X } from 'lucide-react';
import { useEffect } from 'react';

interface EvaluationConfirmModalProps {
    open: boolean;
    processing: boolean;
    submissionTitle: string;
    criteria: CriterionItem[];
    scores: Record<string, string>;
    feedback: string;
    onClose: () => void;
    onConfirm: () => void;
}

function formatPreviewScore(raw: string): string {
    const parsed = Number(raw);
    if (raw.trim() === '' || Number.isNaN(parsed)) {
        return '—';
    }

    return parsed.toLocaleString('pt-BR', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });
}

export function EvaluationConfirmModal({
    open,
    processing,
    submissionTitle,
    criteria,
    scores,
    feedback,
    onClose,
    onConfirm,
}: EvaluationConfirmModalProps) {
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
            aria-labelledby="confirm-evaluation-title"
            onClick={() => {
                if (!processing) {
                    onClose();
                }
            }}
        >
            <div className="nb-card w-full max-w-lg overflow-hidden p-0" onClick={(event) => event.stopPropagation()}>
                <div className="flex items-center justify-between gap-2 border-b-2 border-black bg-[#fbf8f2] px-5 py-2.5 dark:border-neutral-700 dark:bg-neutral-900">
                    <span className="font-mono text-[11px] font-black tracking-widest uppercase opacity-75">
                        SCOREBENCH // CONFIRMAR AVALIAÇÃO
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
                    <div className="flex items-start gap-3 rounded-md border-2 border-black bg-amber-200 p-3.5 text-neutral-950">
                        <AlertTriangle className="mt-0.5 size-5 shrink-0" />
                        <div className="space-y-0.5">
                            <h2 id="confirm-evaluation-title" className="text-sm font-black uppercase">
                                Avaliação definitiva
                            </h2>
                            <p className="text-xs font-semibold leading-relaxed">
                                Após concluir, as notas e comentários de <strong>{submissionTitle}</strong> não poderão
                                ser alterados. Revise o resumo antes de enviar!
                            </p>
                        </div>
                    </div>

                    <div className="nb-card-muted flex flex-col gap-2.5 p-4 text-xs">
                        <p className="font-extrabold uppercase opacity-65">Notas lançadas</p>
                        <ul className="flex flex-col gap-2">
                            {criteria.map((criterion) => (
                                <li
                                    key={criterion.id}
                                    className="flex items-center justify-between gap-3 border-b border-dashed border-current/20 pb-1.5 last:border-b-0 last:pb-0"
                                >
                                    <span className="font-bold">{criterion.name}</span>
                                    <span className="nb-badge bg-emerald-300 font-mono text-xs text-neutral-950">
                                        {formatPreviewScore(scores[criterion.key] ?? '')}
                                    </span>
                                </li>
                            ))}
                        </ul>

                        {feedback.trim() && (
                            <div className="border-t border-black/15 pt-2.5 dark:border-white/15">
                                <p className="font-extrabold uppercase opacity-65">Feedback geral</p>
                                <p className="mt-0.5 line-clamp-3 whitespace-pre-line font-semibold opacity-85">
                                    {feedback}
                                </p>
                            </div>
                        )}
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
                        <button
                            type="button"
                            disabled={processing}
                            onClick={onClose}
                            className="nb-btn nb-btn-secondary"
                        >
                            Revisar notas
                        </button>
                        <button
                            type="button"
                            disabled={processing}
                            onClick={onConfirm}
                            className="nb-btn nb-btn-primary"
                        >
                            <Send className="size-4" />
                            {processing ? 'Enviando avaliação...' : 'Confirmar avaliação'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}