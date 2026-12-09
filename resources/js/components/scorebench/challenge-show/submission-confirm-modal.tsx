import { formatFileSize } from '@/lib/scorebench';
import { AlertTriangle, FileArchive, Send, X } from 'lucide-react';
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
    onClose: () => void;
    onConfirm: () => void;
}

export function SubmissionConfirmModal({
    open,
    processing,
    summary,
    onClose,
    onConfirm,
}: SubmissionConfirmModalProps) {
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
            <div
                className="nb-card w-full max-w-lg overflow-hidden p-0"
                onClick={(event) => event.stopPropagation()}
            >
                <div className="flex items-center justify-between gap-2 border-b-2 border-black bg-[#fbf8f2] px-5 py-2.5 dark:border-neutral-700 dark:bg-neutral-900">
                    <span className="font-mono text-[11px] font-black tracking-widest uppercase opacity-75">
                        SCOREBENCH // CONFIRMAR SUBMISSÃO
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
                            <h2 id="confirm-submission-title" className="text-sm font-black uppercase">
                                Envio único e definitivo
                            </h2>
                            <p className="text-xs font-semibold leading-relaxed">
                                Após confirmar, sua submissão não poderá ser editada nem reenviada! Revise os dados
                                abaixo antes de continuar!
                            </p>
                        </div>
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
                                <dd className="mt-0.5 break-all font-mono font-bold">{summary.repository_url}</dd>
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
                                <dd className="mt-0.5 break-all font-mono font-bold">{summary.demo_url}</dd>
                            </div>
                        )}

                        {summary.notes.trim() && (
                            <div>
                                <dt className="font-extrabold uppercase opacity-65">Observações</dt>
                                <dd className="mt-0.5 line-clamp-3 whitespace-pre-line font-semibold opacity-85">
                                    {summary.notes}
                                </dd>
                            </div>
                        )}
                    </dl>

                    <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
                        <button
                            type="button"
                            disabled={processing}
                            onClick={onClose}
                            className="nb-btn nb-btn-secondary"
                        >
                            Revisar dados
                        </button>
                        <button
                            type="button"
                            disabled={processing}
                            onClick={onConfirm}
                            className="nb-btn nb-btn-primary"
                        >
                            <Send className="size-4" />
                            {processing ? 'Enviando...' : 'Confirmar envio definitivo'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}