import { formatFileSize } from '@/lib/scorebench';
import { FileArchive, Send, X } from 'lucide-react';
import { useEffect } from 'react';

export interface SubmissionConfirmSummary {
    title: string;
    tech_stack: string;
    repository_url: string;
    demo_url: string;
    archive: File | null;
    notes: string;
}

interface SubmissionConfirmModalProps {
    open: boolean;
    processing: boolean;
    summary: SubmissionConfirmSummary;
    appealWindowHours?: number;
    onClose: () => void;
    onConfirm: () => void;
}

export function SubmissionConfirmModal({ open, processing, summary, appealWindowHours = 48, onClose, onConfirm }: SubmissionConfirmModalProps) {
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
            aria-labelledby="confirm-submission-title"
            onClick={() => {
                if (!processing) {
                    onClose();
                }
            }}
        >
            <div className="nb-card w-full max-w-lg overflow-hidden p-0" onClick={(event) => event.stopPropagation()}>
                <div className="flex items-center justify-between gap-2 border-b-2 border-black bg-[#fbf8f2] px-5 py-2.5 dark:border-neutral-700 dark:bg-neutral-900">
                    <span className="font-mono text-[11px] font-black tracking-widest uppercase opacity-75">SCOREBENCH // CONFIRMAR SUBMISSÃO</span>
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

                <div className="space-y-4 p-5">
                    <div className="space-y-1">
                        <h2 id="confirm-submission-title" className="text-sm font-black uppercase">
                            Envio único — revise antes de confirmar
                        </h2>
                        <p className="text-xs leading-relaxed font-semibold">
                            Após confirmar, você não poderá editar nem reenviar sua entrega por conta própria: em caso de indeferimento na
                            homologação, a coordenação poderá abrir uma janela de {appealWindowHours}h (enquanto o desafio estiver aberto) para um
                            único recurso — com ou sem autorização de ajuste — ou aplicar indeferimento definitivo
                        </p>
                    </div>

                    <dl className="nb-card-muted flex flex-col gap-2.5 p-4 text-xs">
                        <div>
                            <dt className="font-extrabold uppercase opacity-65">Título da entrega</dt>
                            <dd className="mt-0.5 text-sm font-black">{summary.title}</dd>
                        </div>

                        {summary.tech_stack.trim() && (
                            <div>
                                <dt className="font-extrabold uppercase opacity-65">Stack utilizada</dt>
                                <dd className="mt-0.5 font-mono font-bold">{summary.tech_stack}</dd>
                            </div>
                        )}

                        {summary.repository_url.trim() && (
                            <div>
                                <dt className="font-extrabold uppercase opacity-65">Repositório Git</dt>
                                <dd className="mt-0.5 font-mono font-bold break-all">{summary.repository_url}</dd>
                            </div>
                        )}

                        {summary.archive && (
                            <div>
                                <dt className="font-extrabold uppercase opacity-65">Arquivo compactado</dt>
                                <dd className="mt-0.5 inline-flex items-center gap-1.5 font-mono font-bold">
                                    <FileArchive className="size-3.5 shrink-0" />
                                    <span className="truncate">{summary.archive.name}</span>
                                    <span className="opacity-70">({formatFileSize(summary.archive.size)})</span>
                                </dd>
                            </div>
                        )}

                        {summary.demo_url.trim() && (
                            <div>
                                <dt className="font-extrabold uppercase opacity-65">Demonstração/Swagger</dt>
                                <dd className="mt-0.5 font-mono font-bold break-all">{summary.demo_url}</dd>
                            </div>
                        )}

                        {summary.notes.trim() && (
                            <div>
                                <dt className="font-extrabold uppercase opacity-65">Observações</dt>
                                <dd className="mt-0.5 line-clamp-3 font-semibold whitespace-pre-line opacity-85">{summary.notes}</dd>
                            </div>
                        )}
                    </dl>

                    <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
                        <button type="button" disabled={processing} onClick={onClose} className="nb-btn nb-btn-secondary">
                            Revisar dados
                        </button>
                        <button type="button" disabled={processing} onClick={onConfirm} className="nb-btn nb-btn-primary">
                            <Send className="size-4" />
                            {processing ? 'Enviando...' : 'Confirmar envio definitivo'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
