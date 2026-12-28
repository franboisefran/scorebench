import { HomologationTimeline } from '@/components/scorebench/homologation-timeline';
import { formatDateTime } from '@/lib/scorebench';
import { type AdminSubmissionItem } from '@/types/scorebench';
import { Check, Download, ExternalLink, FileArchive, Gavel, ShieldAlert, X } from 'lucide-react';
import { useState } from 'react';
import { HomologationModalShell } from './homologation-modal-shell';

interface ResolveAppealModalProps {
    submission: AdminSubmissionItem | null;
    processing: boolean;
    onClose: () => void;
    onResolve: (submissionId: number, decision: 'grant' | 'deny', notes: string) => void;
}

interface ResolveAppealModalContentProps {
    submission: AdminSubmissionItem;
    processing: boolean;
    onClose: () => void;
    onResolve: (submissionId: number, decision: 'grant' | 'deny', notes: string) => void;
}

function ResolveAppealModalContent({ submission, processing, onClose, onResolve }: ResolveAppealModalContentProps) {
    const [decision, setDecision] = useState<'grant' | 'deny' | null>(null);
    const [notes, setNotes] = useState('');

    const requiresNotes = decision === 'deny';

    return (
        <HomologationModalShell
            kicker="SCOREBENCH // ANÁLISE DE RECURSO"
            kickerIcon={<Gavel className="size-3.5" />}
            headerClassName="bg-amber-200 text-neutral-950"
            kickerClassName=""
            maxWidthClass="max-w-2xl"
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

                {submission.homologation_notes && (
                    <div className="nb-card-muted bg-rose-100 p-3 text-xs text-neutral-950">
                        <p className="font-black uppercase">Motivo do indeferimento original</p>
                        <p className="mt-1 leading-relaxed whitespace-pre-wrap">{submission.homologation_notes}</p>
                    </div>
                )}

                <div className="nb-card-muted bg-amber-100 p-3 text-xs text-neutral-950">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-black uppercase">Recurso enviado pelo candidato</p>
                        {submission.appealed_at && (
                            <span className="font-mono text-[10px] font-bold opacity-75">{formatDateTime(submission.appealed_at)}</span>
                        )}
                    </div>
                    <p className="mt-1 leading-relaxed whitespace-pre-wrap">{submission.appeal_reason}</p>
                </div>

                {submission.allow_resubmission ? (
                    <div className="flex flex-wrap items-center gap-2 rounded-md border-2 border-black/20 bg-[#fbf8f2] p-3 dark:border-neutral-700 dark:bg-neutral-900">
                        <span className="w-full text-[11px] font-black uppercase opacity-70">Entrega atualizada para conferência</span>

                        {submission.has_archive && (
                            <a href={`/submissions/${submission.id}/archive`} className="nb-btn nb-btn-primary px-2.5 py-1 text-xs">
                                <Download className="size-3.5" />
                                Baixar arquivo .zip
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
                            Ver entrega completa
                        </a>
                    </div>
                ) : (
                    submission.repository_url && (
                        <div className="flex items-center">
                            <a
                                href={submission.repository_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="nb-btn nb-btn-secondary px-2.5 py-1 text-xs"
                            >
                                <ExternalLink className="size-3.5" />
                                Abrir repositório
                            </a>
                        </div>
                    )
                )}

                <HomologationTimeline events={submission.homologation_events} />

                <div className="flex flex-col gap-2 border-t border-black/15 pt-3 dark:border-white/15">
                    <span className="text-xs font-extrabold uppercase">Decisão da coordenação</span>
                    <div className="grid gap-2 sm:grid-cols-2">
                        <button
                            type="button"
                            onClick={() => setDecision('grant')}
                            className={`flex cursor-pointer items-center gap-2 rounded-md border-2 border-black p-3 text-left text-xs font-black transition-all ${
                                decision === 'grant'
                                    ? 'bg-emerald-200 text-neutral-950 shadow-[2px_2px_0_0_#000]'
                                    : 'bg-[#fbf8f2] text-neutral-950 opacity-70 hover:opacity-100 dark:bg-neutral-900 dark:text-neutral-100'
                            }`}
                        >
                            <Check className="size-4 shrink-0" />
                            Deferir e homologar
                        </button>
                        <button
                            type="button"
                            onClick={() => setDecision('deny')}
                            className={`flex cursor-pointer items-center gap-2 rounded-md border-2 border-black p-3 text-left text-xs font-black transition-all ${
                                decision === 'deny'
                                    ? 'bg-rose-200 text-neutral-950 shadow-[2px_2px_0_0_#000]'
                                    : 'bg-[#fbf8f2] text-neutral-950 opacity-70 hover:opacity-100 dark:bg-neutral-900 dark:text-neutral-100'
                            }`}
                        >
                            <ShieldAlert className="size-4 shrink-0" />
                            Manter indeferimento (definitivo)
                        </button>
                    </div>
                </div>

                <div className="flex flex-col gap-1">
                    <label htmlFor="modal-appeal-decision-notes" className="text-xs font-extrabold uppercase">
                        Parecer da coordenação{' '}
                        {requiresNotes ? (
                            <span className="text-rose-600">*</span>
                        ) : (
                            <span className="font-semibold normal-case opacity-60">(opcional)</span>
                        )}
                    </label>
                    <textarea
                        id="modal-appeal-decision-notes"
                        rows={3}
                        className="nb-input"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder={
                            decision === 'grant'
                                ? 'Ex.: Acesso ao repositório verificado; entrega homologada'
                                : 'Explique por que o indeferimento está sendo mantido definitivamente...'
                        }
                        required={requiresNotes}
                    />
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                    <button type="button" disabled={processing} onClick={onClose} className="nb-btn nb-btn-secondary text-xs">
                        Cancelar
                    </button>
                    <button
                        type="button"
                        disabled={processing || !decision || (requiresNotes && notes.trim() === '')}
                        onClick={() => {
                            if (decision) {
                                onResolve(submission.id, decision, notes);
                            }
                        }}
                        className={`nb-btn text-xs ${decision === 'grant' ? 'nb-btn-primary' : 'nb-btn-danger'}`}
                    >
                        {decision === 'grant' ? <Check className="size-3.5" /> : <X className="size-3.5" />}
                        {processing ? 'Registrando...' : decision === 'grant' ? 'Confirmar deferimento' : 'Confirmar indeferimento definitivo'}
                    </button>
                </div>
            </div>
        </HomologationModalShell>
    );
}

export function ResolveAppealModal({ submission, processing, onClose, onResolve }: ResolveAppealModalProps) {
    if (!submission) {
        return null;
    }

    return <ResolveAppealModalContent key={submission.id} submission={submission} processing={processing} onClose={onClose} onResolve={onResolve} />;
}
