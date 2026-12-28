import { type AdminSubmissionItem } from '@/types/scorebench';
import { AlertTriangle, Check, Download, ExternalLink, FileArchive, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { HomologationModalShell } from './homologation-modal-shell';

interface ApproveSubmissionModalProps {
    submission: AdminSubmissionItem | null;
    processing: boolean;
    onClose: () => void;
    onConfirm: (submissionId: number, notes: string) => void;
}

interface ApproveSubmissionModalContentProps {
    submission: AdminSubmissionItem;
    processing: boolean;
    onClose: () => void;
    onConfirm: (submissionId: number, notes: string) => void;
}

function ApproveSubmissionModalContent({ submission, processing, onClose, onConfirm }: ApproveSubmissionModalContentProps) {
    const [notes, setNotes] = useState('');

    return (
        <HomologationModalShell
            kicker="SCOREBENCH // HOMOLOGAR SUBMISSÃO"
            kickerIcon={<ShieldCheck className="size-3.5" />}
            headerClassName="bg-emerald-200 text-neutral-950"
            kickerClassName=""
            maxWidthClass="max-w-lg"
            processing={processing}
            onClose={onClose}
        >
            <div className="flex flex-col gap-4 p-5">
                <div>
                    <p className="text-sm font-black">{submission.title}</p>
                    <p className="text-xs font-semibold opacity-75">
                        {submission.candidate_name} ({submission.candidate_email})
                    </p>
                </div>

                <div className="flex items-start gap-2 rounded-md border-2 border-black bg-amber-100 p-3 text-xs font-semibold text-neutral-950">
                    <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                    <p>
                        A homologação é <strong>definitiva</strong>: após confirmada, esta entrega fica apta para alocação da banca e não poderá mais
                        ter o status alterado
                    </p>
                </div>

                {(submission.has_archive || submission.repository_url) && (
                    <div className="flex flex-wrap items-center gap-2 rounded-md border-2 border-black/20 bg-[#fbf8f2] p-3 dark:border-neutral-700 dark:bg-neutral-900">
                        <span className="w-full text-[11px] font-black uppercase opacity-70">Conferência rápida da entrega</span>

                        {submission.has_archive && (
                            <a href={`/submissions/${submission.id}/archive`} className="nb-btn nb-btn-secondary px-2.5 py-1 text-xs">
                                <Download className="size-3.5" />
                                Baixar .zip
                            </a>
                        )}

                        {submission.repository_url && (
                            <a
                                href={submission.repository_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="nb-btn nb-btn-secondary px-2.5 py-1 text-xs"
                            >
                                <ExternalLink className="size-3.5" />
                                Abrir repositório
                            </a>
                        )}

                        <a
                            href={`/submissions/${submission.id}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="nb-btn nb-btn-secondary px-2.5 py-1 text-xs"
                        >
                            <FileArchive className="size-3.5" />
                            Ver detalhes
                        </a>
                    </div>
                )}

                <div className="flex flex-col gap-1">
                    <label htmlFor="modal-approve-notes" className="text-xs font-extrabold uppercase">
                        Observação <span className="font-semibold normal-case opacity-60">(opcional)</span>
                    </label>
                    <textarea
                        id="modal-approve-notes"
                        rows={2}
                        className="nb-input"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Ex.: Pacote .zip íntegro e dentro dos requisitos do edital"
                    />
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                    <button type="button" disabled={processing} onClick={onClose} className="nb-btn nb-btn-secondary text-xs">
                        Cancelar
                    </button>
                    <button
                        type="button"
                        disabled={processing}
                        onClick={() => onConfirm(submission.id, notes)}
                        className="nb-btn nb-btn-primary text-xs"
                    >
                        <Check className="size-3.5" />
                        {processing ? 'Homologando...' : 'Confirmar homologação'}
                    </button>
                </div>
            </div>
        </HomologationModalShell>
    );
}

export function ApproveSubmissionModal({ submission, processing, onClose, onConfirm }: ApproveSubmissionModalProps) {
    if (!submission) {
        return null;
    }

    return (
        <ApproveSubmissionModalContent key={submission.id} submission={submission} processing={processing} onClose={onClose} onConfirm={onConfirm} />
    );
}
