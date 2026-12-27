import { HomologationTimeline } from '@/components/scorebench/homologation-timeline';
import { formatDateTime } from '@/lib/scorebench';
import { type AdminSubmissionItem, type HomologationRejectionMode, type HomologationStatus } from '@/types/scorebench';
import { AlertTriangle, Check, CheckCheck, Download, ExternalLink, FileArchive, Gavel, RotateCcw, ShieldAlert, ShieldCheck, X } from 'lucide-react';
import { useEffect, useState } from 'react';

interface RejectionModeSelectorProps {
    value: HomologationRejectionMode | null;
    onChange: (mode: HomologationRejectionMode) => void;
    appealWindowHours: number;
}

function RejectionModeSelector({ value, onChange, appealWindowHours }: RejectionModeSelectorProps) {
    const options: { value: HomologationRejectionMode; title: string; description: string }[] = [
        {
            value: 'with_appeal',
            title: `Indeferir com recurso (${appealWindowHours}h — entrega congelada)`,
            description: 'Candidato pode enviar uma justificativa (ex.: liberar acesso a repositório privado) sem trocar arquivos ou links',
        },
        {
            value: 'with_resubmission',
            title: `Indeferir com autorização de ajuste (${appealWindowHours}h)`,
            description:
                'Permite um recurso com atualização de links ou substituição do arquivo .zip (ideal para falha sanável ou arquivo corrompido)',
        },
        {
            value: 'definitive',
            title: 'Indeferimento definitivo (sem recurso)',
            description: 'Encerra a possibilidade de recurso imediatamente para o candidato (casos de fraude, plágio ou entrega inválida)',
        },
    ];

    return (
        <div className="flex flex-col gap-2">
            <span className="text-xs font-extrabold uppercase">
                Modalidade do indeferimento <span className="text-rose-600">*</span>
            </span>
            <div className="flex flex-col gap-2">
                {options.map((option) => {
                    const selected = value === option.value;

                    return (
                        <label
                            key={option.value}
                            className={`flex cursor-pointer items-start gap-2.5 rounded-md border-2 border-black p-3 text-xs transition-colors ${
                                selected
                                    ? option.value === 'definitive'
                                        ? 'bg-rose-200 text-neutral-950'
                                        : 'bg-amber-200 text-neutral-950'
                                    : 'bg-[#fbf8f2] text-neutral-950 hover:bg-amber-50 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100'
                            }`}
                        >
                            <input
                                type="radio"
                                name="rejection_mode"
                                value={option.value}
                                checked={selected}
                                onChange={() => onChange(option.value)}
                                className="mt-0.5 accent-black"
                            />
                            <div className="space-y-0.5">
                                <p className="font-black">{option.title}</p>
                                <p className="leading-relaxed opacity-80">{option.description}</p>
                            </div>
                        </label>
                    );
                })}
            </div>
        </div>
    );
}

/* 1. MODAL DE CONFIRMAÇÃO DE HOMOLOGAÇÃO (ENTREGA PENDENTE) */

interface ApproveSubmissionModalProps {
    submission: AdminSubmissionItem | null;
    processing: boolean;
    onClose: () => void;
    onConfirm: (submissionId: number, notes: string) => void;
}

export function ApproveSubmissionModal({ submission, processing, onClose, onConfirm }: ApproveSubmissionModalProps) {
    const [notes, setNotes] = useState('');

    useEffect(() => {
        if (!submission) {
            return;
        }

        function handleKeyDown(event: KeyboardEvent): void {
            if (event.key === 'Escape' && !processing) {
                onClose();
            }
        }

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [submission, processing, onClose]);

    if (!submission) {
        return null;
    }

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
            role="dialog"
            aria-modal="true"
            onClick={() => !processing && onClose()}
        >
            <div className="nb-card max-h-[90vh] w-full max-w-lg overflow-y-auto p-0" onClick={(e) => e.stopPropagation()}>
                <div className="flex items-center justify-between gap-2 border-b-2 border-black bg-emerald-200 px-5 py-2.5 text-neutral-950">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-black tracking-widest uppercase">
                        <ShieldCheck className="size-3.5" />
                        SCOREBENCH // HOMOLOGAR SUBMISSÃO
                    </span>
                    <button
                        type="button"
                        disabled={processing}
                        onClick={onClose}
                        aria-label="Fechar"
                        className="rounded-sm p-1 opacity-70 hover:opacity-100"
                    >
                        <X className="size-4" />
                    </button>
                </div>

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
                            A homologação é <strong>definitiva</strong>: após confirmada, esta entrega fica apta para alocação da banca e não poderá
                            mais ter o status alterado.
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
            </div>
        </div>
    );
}

/* 2. MODAL DE HOMOLOGAÇÃO EM LOTE */

interface ApproveAllPendingModalProps {
    open: boolean;
    pendingCount: number;
    processing: boolean;
    onClose: () => void;
    onConfirm: () => void;
}

export function ApproveAllPendingModal({ open, pendingCount, processing, onClose, onConfirm }: ApproveAllPendingModalProps) {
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
            onClick={() => !processing && onClose()}
        >
            <div className="nb-card w-full max-w-md overflow-hidden p-0" onClick={(e) => e.stopPropagation()}>
                <div className="flex items-center justify-between gap-2 border-b-2 border-black bg-emerald-200 px-5 py-2.5 text-neutral-950">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-black tracking-widest uppercase">
                        <CheckCheck className="size-3.5" />
                        SCOREBENCH // HOMOLOGAR EM LOTE
                    </span>
                    <button
                        type="button"
                        disabled={processing}
                        onClick={onClose}
                        aria-label="Fechar"
                        className="rounded-sm p-1 opacity-70 hover:opacity-100"
                    >
                        <X className="size-4" />
                    </button>
                </div>

                <div className="flex flex-col gap-4 p-5">
                    <p className="text-sm font-bold">
                        Homologar{' '}
                        <strong>
                            {pendingCount} {pendingCount === 1 ? 'submissão pendente' : 'submissões pendentes'}
                        </strong>
                        ?
                    </p>

                    <div className="flex items-start gap-2 rounded-md border-2 border-black bg-amber-100 p-3 text-xs font-semibold text-neutral-950">
                        <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                        <p>
                            Esta ação é <strong>definitiva</strong>: todas as entregas pendentes passarão para homologadas e não poderão mais ter o
                            status alterado.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                        <button type="button" disabled={processing} onClick={onClose} className="nb-btn nb-btn-secondary text-xs">
                            Cancelar
                        </button>
                        <button type="button" disabled={processing} onClick={onConfirm} className="nb-btn nb-btn-primary text-xs">
                            <CheckCheck className="size-3.5" />
                            {processing ? 'Homologando...' : 'Confirmar homologação em lote'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}

/* 3. MODAL DE INDEFERIMENTO (ENTREGA PENDENTE) */

interface RejectSubmissionModalProps {
    submission: AdminSubmissionItem | null;
    appealWindowHours: number;
    processing: boolean;
    onClose: () => void;
    onConfirm: (submissionId: number, mode: HomologationRejectionMode, notes: string) => void;
}

export function RejectSubmissionModal({ submission, appealWindowHours, processing, onClose, onConfirm }: RejectSubmissionModalProps) {
    const [mode, setMode] = useState<HomologationRejectionMode | null>(null);
    const [notes, setNotes] = useState('');

    useEffect(() => {
        if (!submission) {
            return;
        }

        function handleKeyDown(event: KeyboardEvent): void {
            if (event.key === 'Escape' && !processing) {
                onClose();
            }
        }

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [submission, processing, onClose]);

    if (!submission) {
        return null;
    }

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
            role="dialog"
            aria-modal="true"
            onClick={() => !processing && onClose()}
        >
            <div className="nb-card max-h-[90vh] w-full max-w-xl overflow-y-auto p-0" onClick={(e) => e.stopPropagation()}>
                <div className="flex items-center justify-between gap-2 border-b-2 border-black bg-[#fbf8f2] px-5 py-2.5 dark:border-neutral-700 dark:bg-neutral-900">
                    <span className="font-mono text-[11px] font-black tracking-widest uppercase opacity-75">SCOREBENCH // INDEFERIR SUBMISSÃO</span>
                    <button
                        type="button"
                        disabled={processing}
                        onClick={onClose}
                        aria-label="Fechar"
                        className="rounded-sm p-1 opacity-70 hover:opacity-100"
                    >
                        <X className="size-4" />
                    </button>
                </div>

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
                            onClick={() => mode && onConfirm(submission.id, mode, notes)}
                            className="nb-btn nb-btn-danger text-xs"
                        >
                            <X className="size-3.5" />
                            {processing ? 'Salvando...' : 'Confirmar indeferimento'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}

/* 4. MODAL DE ANÁLISE DE RECURSO (RECURSO PENDENTE) */

interface ResolveAppealModalProps {
    submission: AdminSubmissionItem | null;
    processing: boolean;
    onClose: () => void;
    onResolve: (submissionId: number, decision: 'grant' | 'deny', notes: string) => void;
}

export function ResolveAppealModal({ submission, processing, onClose, onResolve }: ResolveAppealModalProps) {
    const [decision, setDecision] = useState<'grant' | 'deny' | null>(null);
    const [notes, setNotes] = useState('');

    useEffect(() => {
        if (!submission) {
            return;
        }

        function handleKeyDown(event: KeyboardEvent): void {
            if (event.key === 'Escape' && !processing) {
                onClose();
            }
        }

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [submission, processing, onClose]);

    if (!submission) {
        return null;
    }

    const requiresNotes = decision === 'deny';

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
            role="dialog"
            aria-modal="true"
            onClick={() => !processing && onClose()}
        >
            <div className="nb-card max-h-[90vh] w-full max-w-2xl overflow-y-auto p-0" onClick={(e) => e.stopPropagation()}>
                <div className="flex items-center justify-between gap-2 border-b-2 border-black bg-amber-200 px-5 py-2.5 text-neutral-950">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-black tracking-widest uppercase">
                        <Gavel className="size-3.5" />
                        SCOREBENCH // ANÁLISE DE RECURSO
                    </span>
                    <button
                        type="button"
                        disabled={processing}
                        onClick={onClose}
                        aria-label="Fechar"
                        className="rounded-sm p-1 opacity-70 hover:opacity-100"
                    >
                        <X className="size-4" />
                    </button>
                </div>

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
                            onClick={() => decision && onResolve(submission.id, decision, notes)}
                            className={`nb-btn text-xs ${decision === 'grant' ? 'nb-btn-primary' : 'nb-btn-danger'}`}
                        >
                            {decision === 'grant' ? <Check className="size-3.5" /> : <X className="size-3.5" />}
                            {processing ? 'Registrando...' : decision === 'grant' ? 'Confirmar deferimento' : 'Confirmar indeferimento definitivo'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}

/* 5. MODAL DE REVERSÃO MANUAL (INDEFERIMENTO NÃO DEFINITIVO) */

interface RevertHomologationModalProps {
    submission: AdminSubmissionItem | null;
    appealWindowHours: number;
    processing: boolean;
    onClose: () => void;
    onConfirm: (submissionId: number, targetStatus: HomologationStatus, mode: HomologationRejectionMode, notes: string) => void;
}

export function RevertHomologationModal({ submission, appealWindowHours, processing, onClose, onConfirm }: RevertHomologationModalProps) {
    const [targetStatus, setTargetStatus] = useState<HomologationStatus | null>(null);
    const [mode, setMode] = useState<HomologationRejectionMode | null>(null);
    const [notes, setNotes] = useState('');

    useEffect(() => {
        if (!submission) {
            return;
        }

        function handleKeyDown(event: KeyboardEvent): void {
            if (event.key === 'Escape' && !processing) {
                onClose();
            }
        }

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [submission, processing, onClose]);

    if (!submission) {
        return null;
    }

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
            role="dialog"
            aria-modal="true"
            onClick={() => !processing && onClose()}
        >
            <div className="nb-card max-h-[90vh] w-full max-w-2xl overflow-y-auto p-0" onClick={(e) => e.stopPropagation()}>
                <div className="flex items-center justify-between gap-2 border-b-2 border-black bg-[#fbf8f2] px-5 py-2.5 dark:border-neutral-700 dark:bg-neutral-900">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-black tracking-widest uppercase opacity-75">
                        <RotateCcw className="size-3.5" />
                        SCOREBENCH // REVERTER INDEFERIMENTO
                    </span>
                    <button
                        type="button"
                        disabled={processing}
                        onClick={onClose}
                        aria-label="Fechar"
                        className="rounded-sm p-1 opacity-70 hover:opacity-100"
                    >
                        <X className="size-4" />
                    </button>
                </div>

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
                            onClick={() => targetStatus && onConfirm(submission.id, targetStatus, mode ?? 'with_appeal', notes)}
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
            </div>
        </div>
    );
}
