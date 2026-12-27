import { Trash2, X } from 'lucide-react';
import { type SubmitEvent, useEffect, useState } from 'react';

interface DeleteClosedChallengeModalProps {
    open: boolean;
    slug: string;
    processing: boolean;
    deleting: boolean;
    onClose: () => void;
    onConfirm: (confirmationSlug: string) => void;
}

function DeleteClosedChallengeModalContent({
    slug,
    processing,
    deleting,
    onClose,
    onConfirm,
}: Omit<DeleteClosedChallengeModalProps, 'open'>) {
    const [confirmationSlug, setConfirmationSlug] = useState('');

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

        onConfirm(trimmedSlug);
    }

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-closed-modal-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
            onClick={(event) => {
                if (event.target === event.currentTarget && !processing) {
                    onClose();
                }
            }}
        >
            <div className="nb-card w-full max-w-lg overflow-hidden p-0">
                <div className="nb-topbar bg-rose-200 text-neutral-950">
                    <span className="font-mono text-[11px] font-black tracking-widest uppercase">SCOREBENCH // EXCLUIR DESAFIO</span>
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
                            {deleting ? 'Excluindo...' : 'Confirmar exclusão'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

export function DeleteClosedChallengeModal({ open, ...props }: DeleteClosedChallengeModalProps) {
    if (!open) {
        return null;
    }

    return <DeleteClosedChallengeModalContent {...props} />;
}