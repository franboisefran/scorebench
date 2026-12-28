import { HomologationTimeline } from '@/components/scorebench/homologation-timeline';
import { type AdminSubmissionItem, type HomologationRejectionMode, type HomologationStatus } from '@/types/scorebench';
import { AlertTriangle, Check, RotateCcw, X } from 'lucide-react';
import { useState } from 'react';
import { HomologationModalShell } from './homologation-modal-shell';
import { RejectionModeSelector } from './rejection-mode-selector';

interface RevertHomologationModalProps {
    submission: AdminSubmissionItem | null;
    appealWindowHours: number;
    processing: boolean;
    onClose: () => void;
    onConfirm: (submissionId: number, targetStatus: HomologationStatus, mode: HomologationRejectionMode, notes: string) => void;
}

interface RevertHomologationModalContentProps {
    submission: AdminSubmissionItem;
    appealWindowHours: number;
    processing: boolean;
    onClose: () => void;
    onConfirm: (submissionId: number, targetStatus: HomologationStatus, mode: HomologationRejectionMode, notes: string) => void;
}

function RevertHomologationModalContent({ submission, appealWindowHours, processing, onClose, onConfirm }: RevertHomologationModalContentProps) {
    const [targetStatus, setTargetStatus] = useState<HomologationStatus | null>(null);
    const [mode, setMode] = useState<HomologationRejectionMode | null>(null);
    const [notes, setNotes] = useState('');

    return (
        <HomologationModalShell
            kicker="SCOREBENCH // REVERTER INDEFERIMENTO"
            kickerIcon={<RotateCcw className="size-3.5" />}
            maxWidthClass="max-w-2xl"
            processing={processing}
            onClose={onClose}
        >
            <div className="flex flex-col gap-4 p-5">
                <div>
                    <p className="text-sm font-black">{submission.title}</p>
                    <p className="text-xs font-semibold opacity-75">
                        {submission.candidate_name} • Situação atual: <strong>{submission.homologation_status_label}</strong>
                    </p>
                </div>

                <div className="flex items-start gap-2 rounded-md border-2 border-black bg-amber-100 p-3 text-xs font-semibold text-neutral-950">
                    <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                    <div className="space-y-1">
                        <p>Toda reversão fica registrada no histórico de auditoria com justificativa obrigatória</p>
                        <p>Ao homologar, a decisão torna-se definitiva e o status não poderá mais ser alterado</p>
                    </div>
                </div>

                <HomologationTimeline events={submission.homologation_events} />

                <div className="flex flex-col gap-2 border-t border-black/15 pt-3 dark:border-white/15">
                    <span className="text-xs font-extrabold uppercase">Nova situação</span>
                    <div className="grid gap-2 sm:grid-cols-2">
                        <button
                            type="button"
                            onClick={() => setTargetStatus('approved')}
                            className={`flex cursor-pointer items-center gap-2 rounded-md border-2 border-black p-3 text-left text-xs font-black transition-all ${
                                targetStatus === 'approved'
                                    ? 'bg-emerald-200 text-neutral-950 shadow-[2px_2px_0_0_#000]'
                                    : 'bg-[#fbf8f2] text-neutral-950 hover:bg-emerald-50 dark:bg-neutral-900 dark:text-neutral-100'
                            }`}
                        >
                            <Check className="size-4 shrink-0" />
                            Homologar entrega
                        </button>
                        <button
                            type="button"
                            onClick={() => setTargetStatus('rejected')}
                            className={`flex cursor-pointer items-center gap-2 rounded-md border-2 border-black p-3 text-left text-xs font-black transition-all ${
                                targetStatus === 'rejected'
                                    ? 'bg-rose-200 text-neutral-950 shadow-[2px_2px_0_0_#000]'
                                    : 'bg-[#fbf8f2] text-neutral-950 hover:bg-rose-50 dark:bg-neutral-900 dark:text-neutral-100'
                            }`}
                        >
                            <X className="size-4 shrink-0" />
                            Alterar modalidade de indeferimento
                        </button>
                    </div>
                </div>

                {targetStatus === 'rejected' && <RejectionModeSelector value={mode} onChange={setMode} appealWindowHours={appealWindowHours} />}

                <div className="flex flex-col gap-1">
                    <label htmlFor="modal-revert-notes" className="text-xs font-extrabold uppercase">
                        Justificativa da reversão <span className="text-rose-600">*</span>
                    </label>
                    <textarea
                        id="modal-revert-notes"
                        rows={3}
                        className="nb-input"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Registre o motivo da alteração de decisão para a trilha de auditoria..."
                        required
                    />
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                    <button type="button" disabled={processing} onClick={onClose} className="nb-btn nb-btn-secondary text-xs">
                        Cancelar
                    </button>
                    <button
                        type="button"
                        disabled={processing || !targetStatus || (targetStatus === 'rejected' && !mode) || notes.trim() === ''}
                        onClick={() => {
                            if (targetStatus) {
                                onConfirm(submission.id, targetStatus, mode ?? 'with_appeal', notes);
                            }
                        }}
                        className={`nb-btn text-xs ${targetStatus === 'rejected' ? 'nb-btn-danger' : 'nb-btn-primary'}`}
                    >
                        <RotateCcw className="size-3.5" />
                        {processing
                            ? 'Salvando...'
                            : targetStatus === 'approved'
                              ? 'Confirmar homologação'
                              : targetStatus === 'rejected'
                                ? 'Confirmar indeferimento'
                                : 'Confirmar reversão'}
                    </button>
                </div>
            </div>
        </HomologationModalShell>
    );
}

export function RevertHomologationModal({ submission, appealWindowHours, processing, onClose, onConfirm }: RevertHomologationModalProps) {
    if (!submission) {
        return null;
    }

    return (
        <RevertHomologationModalContent
            key={submission.id}
            submission={submission}
            appealWindowHours={appealWindowHours}
            processing={processing}
            onClose={onClose}
            onConfirm={onConfirm}
        />
    );
}
