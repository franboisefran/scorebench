import { formatFileSize } from '@/lib/scorebench';
import { AlertTriangle, Paperclip, Trash2, Upload, X } from 'lucide-react';
import { type SubmitEvent, useEffect, useRef, useState } from 'react';

export interface EarlyCloseSubmitPayload {
    confirmationSlug: string;
    closureReason: string | null;
    closureDocument: File | null;
}

interface EarlyCloseChallengeModalProps {
    open: boolean;
    slug: string;
    processing: boolean;
    transitioning: boolean;
    closureReasonError?: string;
    closureDocumentError?: string;
    onClose: () => void;
    onSubmit: (payload: EarlyCloseSubmitPayload) => void;
}

function EarlyCloseChallengeModalContent({
    slug,
    processing,
    transitioning,
    closureReasonError,
    closureDocumentError,
    onClose,
    onSubmit,
}: Omit<EarlyCloseChallengeModalProps, 'open'>) {
    const [confirmationSlug, setConfirmationSlug] = useState('');
    const [closureReason, setClosureReason] = useState('');
    const [closureDocument, setClosureDocument] = useState<File | null>(null);
    const closureFileInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        function handleKeyDown(event: KeyboardEvent): void {
            if (event.key === 'Escape' && !processing) {
                onClose();
            }
        }

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [processing, onClose]);

    function handleSubmit(event: SubmitEvent<HTMLFormElement>): void {
        event.preventDefault();

        const trimmedSlug = confirmationSlug.trim();

        if (trimmedSlug !== slug) {
            return;
        }

        const trimmedReason = closureReason.trim();

        onSubmit({
            confirmationSlug: trimmedSlug,
            closureReason: trimmedReason !== '' ? trimmedReason : null,
            closureDocument,
        });
    }

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="early-close-modal-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
            onClick={(event) => {
                if (event.target === event.currentTarget && !processing) {
                    onClose();
                }
            }}
        >
            <div className="nb-card max-h-[90vh] w-full max-w-lg overflow-y-auto p-0">
                <div className="nb-topbar bg-rose-200 text-neutral-950">
                    <span className="font-mono text-[11px] font-black tracking-widest uppercase">SCOREBENCH // ENCERRAMENTO ANTECIPADO</span>
                    <button
                        type="button"
                        disabled={processing}
                        onClick={onClose}
                        aria-label="Fechar"
                        className="cursor-pointer rounded-xs p-0.5 opacity-75 hover:opacity-100 disabled:opacity-40"
                    >
                        <X className="size-4" />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="flex flex-col gap-4 p-5">
                    <div className="flex items-start gap-3">
                        <div className="flex size-10 shrink-0 items-center justify-center rounded-md border-2 border-black bg-rose-200 text-neutral-950 shadow-[2px_2px_0_0_#000]">
                            <AlertTriangle className="size-5" />
                        </div>
                        <div className="space-y-1">
                            <h3 id="early-close-modal-title" className="text-lg leading-tight font-black">
                                Encerrar desafio aberto antecipadamente?
                            </h3>
                            <p className="text-xs leading-relaxed opacity-80">
                                Desafios abertos não podem ser excluídos diretamente - esta ação muda o status para <strong>Encerrado</strong>,
                                bloqueia novas submissões e registra a justificativa no histórico do desafio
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
                        {closureReasonError && <p className="text-xs font-bold text-rose-600">{closureReasonError}</p>}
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
                        {closureDocumentError && <p className="text-xs font-bold text-rose-600">{closureDocumentError}</p>}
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
                            value={confirmationSlug}
                            onChange={(e) => setConfirmationSlug(e.target.value)}
                            placeholder={slug}
                            required
                        />
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-1">
                        <button type="button" disabled={processing} onClick={onClose} className="nb-btn nb-btn-secondary text-xs">
                            Cancelar
                        </button>
                        <button type="submit" disabled={processing || confirmationSlug.trim() !== slug} className="nb-btn nb-btn-danger text-xs">
                            {transitioning ? 'Encerrando...' : 'Confirmar encerramento'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

export function EarlyCloseChallengeModal({ open, ...props }: EarlyCloseChallengeModalProps) {
    if (!open) {
        return null;
    }

    return <EarlyCloseChallengeModalContent {...props} />;
}
