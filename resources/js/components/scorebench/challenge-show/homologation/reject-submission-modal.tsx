import { type AdminSubmissionItem, type HomologationRejectionMode } from '@/types/scorebench';
import { X } from 'lucide-react';
import { useState } from 'react';
import { HomologationModalShell } from './homologation-modal-shell';
import { RejectionModeSelector } from './rejection-mode-selector';

interface RejectSubmissionModalProps {
    submission: AdminSubmissionItem | null;
    appealWindowHours: number;
    processing: boolean;
    onClose: () => void;
    onConfirm: (submissionId: number, mode: HomologationRejectionMode, notes: string) => void;
}

interface RejectSubmissionModalContentProps {
    submission: AdminSubmissionItem;
    appealWindowHours: number;
    processing: boolean;
    onClose: () => void;
    onConfirm: (submissionId: number, mode: HomologationRejectionMode, notes: string) => void;
}

function RejectSubmissionModalContent({ submission, appealWindowHours, processing, onClose, onConfirm }: RejectSubmissionModalContentProps) {
    const [mode, setMode] = useState<HomologationRejectionMode | null>(null);
    const [notes, setNotes] = useState('');

    return (
        <HomologationModalShell kicker="SCOREBENCH // INDEFERIR SUBMISSÃO" maxWidthClass="max-w-xl" processing={processing} onClose={onClose}>
            <div className="flex flex-col gap-4 p-5">
                <div>
                    <p className="text-sm font-black">{submission.title}</p>
                    <p className="text-xs font-semibold opacity-75">
                        {submission.candidate_name} ({submission.candidate_email})
                    </p>
                </div>

                <RejectionModeSelector value={mode} onChange={setMode} appealWindowHours={appealWindowHours} />

                <div className="flex flex-col gap-1">
                    <label htmlFor="modal-reject-notes" className="text-xs font-extrabold uppercase">
                        Justificativa do indeferimento <span className="text-rose-600">*</span>
                    </label>
                    <textarea
                        id="modal-reject-notes"
                        rows={3}
                        className="nb-input"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Ex.: Repositório privado ou arquivo .zip corrompido fora do edital"
                        required
                    />
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                    <button type="button" disabled={processing} onClick={onClose} className="nb-btn nb-btn-secondary text-xs">
                        Cancelar
                    </button>
                    <button
                        type="button"
                        disabled={processing || !mode || notes.trim() === ''}
                        onClick={() => {
                            if (mode) {
                                onConfirm(submission.id, mode, notes);
                            }
                        }}
                        className="nb-btn nb-btn-danger text-xs"
                    >
                        <X className="size-3.5" />
                        {processing ? 'Salvando...' : 'Confirmar indeferimento'}
                    </button>
                </div>
            </div>
        </HomologationModalShell>
    );
}

export function RejectSubmissionModal({ submission, appealWindowHours, processing, onClose, onConfirm }: RejectSubmissionModalProps) {
    if (!submission) {
        return null;
    }

    return (
        <RejectSubmissionModalContent
            key={submission.id}
            submission={submission}
            appealWindowHours={appealWindowHours}
            processing={processing}
            onClose={onClose}
            onConfirm={onConfirm}
        />
    );
}
