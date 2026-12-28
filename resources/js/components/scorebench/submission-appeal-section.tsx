import { HomologationTimeline } from '@/components/scorebench/homologation-timeline';
import { AppealStatusBadge } from '@/components/scorebench/status-badge';
import { formatDateTime, formatFileSize } from '@/lib/scorebench';
import { type SubmissionFormat, type SubmissionSummary } from '@/types/scorebench';
import { useForm } from '@inertiajs/react';
import { AlertTriangle, CheckCircle2, Clock, FileArchive, Gavel, Send, ShieldAlert, Trash2, Upload } from 'lucide-react';
import { type SubmitEvent, useRef, useState } from 'react';

interface SubmissionAppealSectionProps {
    submission: SubmissionSummary;
    submissionFormat: SubmissionFormat;
    blindReview?: boolean;
    showTimeline?: boolean;
    blind_review?: boolean;
}

type AppealFormData = {
    reason: string;
    repository_url: string;
    demo_url: string;
    tech_stack: string;
    notes: string;
    archive: File | null;
};

export function SubmissionAppealSection({ submission, submissionFormat, blindReview = false, showTimeline = true }: SubmissionAppealSectionProps) {
    const archiveInputRef = useRef<HTMLInputElement>(null);
    const [formOpen, setFormOpen] = useState(() => typeof window !== 'undefined' && window.location.hash === '#recurso');

    const form = useForm<AppealFormData>({
        reason: '',
        repository_url: submission.repository_url ?? '',
        demo_url: submission.demo_url ?? '',
        tech_stack: submission.tech_stack ?? '',
        notes: submission.notes ?? '',
        archive: null,
    });

    const errors = form.errors as Record<string, string | undefined>;
    const status = submission.homologation_status;
    const appealStatus = submission.appeal_status ?? 'none';
    const allowResubmission = Boolean(submission.allow_resubmission);
    const allowsRepository = !blindReview && (submissionFormat === 'repository' || submissionFormat === 'both');
    const allowsDemoUrl = !blindReview;
    const allowsArchive = submissionFormat === 'archive' || submissionFormat === 'both';
    const events = submission.homologation_events ?? [];

    function clearArchive(): void {
        form.setData('archive', null);
        if (archiveInputRef.current) {
            archiveInputRef.current.value = '';
        }
    }

    function handleSubmitAppeal(event: SubmitEvent<HTMLFormElement>): void {
        event.preventDefault();

        form.transform((data) => {
            if (!allowResubmission) {
                return { reason: data.reason };
            }

            const payload: Record<string, unknown> = {
                reason: data.reason,
                tech_stack: data.tech_stack,
                notes: data.notes,
            };

            if (allowsDemoUrl) {
                payload.demo_url = data.demo_url;
            }

            if (allowsRepository) {
                payload.repository_url = data.repository_url;
            }

            if (allowsArchive && data.archive) {
                payload.archive = data.archive;
            }

            return payload;
        });

        form.post(`/submissions/${submission.id}/appeal`, {
            preserveScroll: true,
            forceFormData: allowResubmission && allowsArchive && Boolean(form.data.archive),
            onSuccess: () => {
                setFormOpen(false);
                form.setData('reason', '');
                clearArchive();
            },
        });
    }

    const hasAnythingToShow = status === 'rejected' || appealStatus !== 'none' || (showTimeline && events.length > 0);

    if (!hasAnythingToShow) {
        return null;
    }

    return (
        <div className="flex flex-col gap-3">
            {/* Motivo do indeferimento */}
            {status === 'rejected' && submission.homologation_notes && (
                <div className="nb-card-muted bg-rose-100 p-3.5 text-xs font-semibold text-neutral-950">
                    <p className="font-black uppercase">Motivo do indeferimento</p>
                    <p className="mt-1 leading-relaxed whitespace-pre-wrap">{submission.homologation_notes}</p>
                </div>
            )}

            {/* Recurso deferido */}
            {status === 'approved' && appealStatus === 'granted' && (
                <div className="nb-card-muted flex items-start gap-2.5 bg-emerald-100 p-3.5 text-xs font-semibold text-neutral-950">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
                    <div className="space-y-1">
                        <p className="font-black uppercase">Recurso deferido — submissão homologada</p>
                        {submission.appeal_decision_notes && (
                            <p className="leading-relaxed whitespace-pre-wrap">{submission.appeal_decision_notes}</p>
                        )}
                    </div>
                </div>
            )}

            {/* Recurso enviado e aguardando análise */}
            {appealStatus === 'pending' && (
                <div className="nb-card-muted flex flex-col gap-2 bg-amber-100 p-3.5 text-xs text-neutral-950">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-black uppercase">
                            <Clock className="size-3.5" />
                            Recurso em análise pela coordenação
                        </span>
                        <AppealStatusBadge status="pending" label={submission.appeal_status_label ?? 'Recurso em análise'} />
                    </div>
                    {submission.appeal_reason && (
                        <p className="leading-relaxed font-semibold whitespace-pre-wrap">
                            <strong>Sua justificativa:</strong> {submission.appeal_reason}
                        </p>
                    )}
                    {submission.appealed_at && (
                        <p className="font-mono text-[11px] font-bold opacity-75">Enviado em {formatDateTime(submission.appealed_at)}</p>
                    )}
                </div>
            )}

            {/* Recurso indeferido -> definitivo */}
            {status === 'rejected' && appealStatus === 'denied' && (
                <div className="nb-card-muted flex items-start gap-2.5 bg-rose-200 p-3.5 text-xs font-semibold text-neutral-950">
                    <ShieldAlert className="mt-0.5 size-4 shrink-0" />
                    <div className="space-y-1">
                        <p className="font-black uppercase">Indeferimento definitivo — recurso não acolhido</p>
                        {submission.appeal_decision_notes && (
                            <p className="leading-relaxed whitespace-pre-wrap">
                                <strong>Parecer da coordenação:</strong> {submission.appeal_decision_notes}
                            </p>
                        )}
                    </div>
                </div>
            )}

            {/* Indeferimento definitivo sem recurso / prazo encerrado */}
            {status === 'rejected' && appealStatus === 'none' && submission.is_definitively_rejected && (
                <div className="nb-card-muted flex items-start gap-2.5 bg-zinc-200 p-3.5 text-xs font-semibold text-neutral-950">
                    <ShieldAlert className="mt-0.5 size-4 shrink-0" />
                    <div className="space-y-0.5">
                        <p className="font-black uppercase">Indeferimento definitivo</p>
                        <p className="leading-relaxed">
                            {!submission.appeal_allowed
                                ? 'A coordenação registrou este indeferimento como definitivo, sem abertura de recurso'
                                : submission.appeal_window_expired
                                  ? `O prazo de recurso encerrou em ${submission.appeal_deadline ? formatDateTime(submission.appeal_deadline) : 'data anterior'}.`
                                  : 'O desafio já avançou de etapa e não aceita mais novos recursos de homologação'}
                        </p>
                    </div>
                </div>
            )}

            {/* Janela de recurso aberta para o candidato */}
            {submission.can_submit_appeal && (
                <div
                    id="recurso"
                    className="nb-card-muted flex scroll-mt-6 flex-col gap-3 bg-amber-50 p-4 text-neutral-950 dark:bg-amber-950/30 dark:text-amber-50"
                >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-1">
                            <p className="inline-flex items-center gap-1.5 text-xs font-black uppercase">
                                <Gavel className="size-3.5" />
                                {allowResubmission
                                    ? 'Você pode interpor recurso (com ajuste autorizado)'
                                    : 'Você pode interpor recurso desta decisão'}
                            </p>
                            <div className="space-y-0.5 text-xs leading-relaxed font-semibold opacity-85">
                                <p>Nenhum recurso foi enviado ainda</p>
                                <p>
                                    {allowResubmission
                                        ? 'A coordenação autorizou que você ajuste sua entrega (links e/ou arquivo .zip) junto com sua justificativa'
                                        : 'Você pode protocolar uma única justificativa contestando o indeferimento ou informando a regularização do acesso (sem alterar os arquivos enviados)'}
                                </p>
                            </div>
                            {submission.appeal_deadline && (
                                <p className="inline-flex items-center gap-1 font-mono text-[11px] font-bold">
                                    <Clock className="size-3" />
                                    Prazo limite: {formatDateTime(submission.appeal_deadline)} (ou enquanto o desafio estiver aberto)
                                </p>
                            )}
                        </div>

                        {!formOpen && (
                            <button type="button" onClick={() => setFormOpen(true)} className="nb-btn nb-btn-primary px-3 py-1.5 text-xs">
                                <Gavel className="size-3.5" />
                                Interpor recurso
                            </button>
                        )}
                    </div>

                    {errors.appeal && <div className="nb-card-muted bg-rose-200 p-2.5 text-xs font-bold text-neutral-950">{errors.appeal}</div>}

                    {formOpen && (
                        <form onSubmit={handleSubmitAppeal} className="flex flex-col gap-3 border-t border-black/15 pt-3 dark:border-white/15">
                            <div className="flex items-start gap-2 rounded-sm border border-black/25 bg-amber-200/80 p-2.5 text-[11px] font-bold text-neutral-950">
                                <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                                <span>Atenção: você pode interpor apenas um recurso para esta submissão - revise as informações antes de enviar</span>
                            </div>

                            <div className="flex flex-col gap-1">
                                <label htmlFor={`appeal-reason-${submission.id}`} className="text-xs font-extrabold uppercase">
                                    Justificativa do recurso <span className="text-rose-600">*</span>
                                </label>
                                <textarea
                                    id={`appeal-reason-${submission.id}`}
                                    rows={3}
                                    className="nb-input"
                                    value={form.data.reason}
                                    onChange={(e) => form.setData('reason', e.target.value)}
                                    placeholder={
                                        allowResubmission
                                            ? 'Explique o ajuste realizado na entrega...'
                                            : 'Ex.: Repositório alterado para público e README adicionado na branch principal...'
                                    }
                                    required
                                    minLength={10}
                                />
                                {errors.reason && <p className="text-xs font-bold text-rose-600">{errors.reason}</p>}
                            </div>

                            {allowResubmission && (
                                <div className="flex flex-col gap-3 rounded-sm border-2 border-dashed border-black/30 bg-white/70 p-3 dark:border-neutral-600 dark:bg-neutral-950/50">
                                    <p className="text-[11px] font-black uppercase opacity-75">Ajuste autorizado da entrega</p>

                                    {allowsRepository && (
                                        <div className="flex flex-col gap-1">
                                            <label htmlFor={`appeal-repo-${submission.id}`} className="text-xs font-extrabold uppercase">
                                                URL do repositório Git
                                            </label>
                                            <input
                                                id={`appeal-repo-${submission.id}`}
                                                type="url"
                                                className="nb-input"
                                                value={form.data.repository_url}
                                                onChange={(e) => form.setData('repository_url', e.target.value)}
                                                placeholder="https://github.com/..."
                                            />
                                            {errors.repository_url && <p className="text-xs font-bold text-rose-600">{errors.repository_url}</p>}
                                        </div>
                                    )}

                                    {allowsArchive && (
                                        <div className="flex flex-col gap-1">
                                            <label htmlFor={`appeal-archive-${submission.id}`} className="text-xs font-extrabold uppercase">
                                                Substituir arquivo .zip{' '}
                                                <span className="font-semibold normal-case opacity-60">(opcional, até 20 MB)</span>
                                            </label>

                                            {form.data.archive ? (
                                                <div className="nb-card-muted flex items-center justify-between gap-2 px-3 py-2">
                                                    <div className="flex min-w-0 items-center gap-2">
                                                        <FileArchive className="size-4 shrink-0" />
                                                        <div className="min-w-0">
                                                            <p className="truncate text-xs font-bold">{form.data.archive.name}</p>
                                                            <p className="font-mono text-[11px] opacity-70">
                                                                {formatFileSize(form.data.archive.size)}
                                                            </p>
                                                        </div>
                                                    </div>
                                                    <button type="button" onClick={clearArchive} className="nb-btn nb-btn-danger px-2 py-1 text-xs">
                                                        <Trash2 className="size-3.5" />
                                                    </button>
                                                </div>
                                            ) : (
                                                <label
                                                    htmlFor={`appeal-archive-${submission.id}`}
                                                    className="flex cursor-pointer items-center justify-center gap-2 rounded-md border-2 border-dashed border-black/35 bg-[#fbf8f2] px-3 py-3 text-xs font-extrabold hover:border-black dark:border-neutral-600 dark:bg-neutral-900/50"
                                                >
                                                    <Upload className="size-3.5" />
                                                    <span>
                                                        {submission.archive
                                                            ? `Enviar novo .zip (atual: ${submission.archive.name})`
                                                            : 'Anexar arquivo .zip'}
                                                    </span>
                                                </label>
                                            )}

                                            <input
                                                ref={archiveInputRef}
                                                id={`appeal-archive-${submission.id}`}
                                                type="file"
                                                accept=".zip,application/zip"
                                                className="hidden"
                                                onChange={(e) => form.setData('archive', e.target.files?.[0] ?? null)}
                                            />
                                            {errors.archive && <p className="text-xs font-bold text-rose-600">{errors.archive}</p>}
                                        </div>
                                    )}

                                    <div className={allowsDemoUrl ? 'grid gap-3 sm:grid-cols-2' : 'grid gap-3'}>
                                        {allowsDemoUrl && (
                                            <div className="flex flex-col gap-1">
                                                <label htmlFor={`appeal-demo-${submission.id}`} className="text-xs font-extrabold uppercase">
                                                    Demonstração / Swagger
                                                </label>
                                                <input
                                                    id={`appeal-demo-${submission.id}`}
                                                    type="url"
                                                    className="nb-input"
                                                    value={form.data.demo_url}
                                                    onChange={(e) => form.setData('demo_url', e.target.value)}
                                                    placeholder="https://..."
                                                />
                                                {errors.demo_url && <p className="text-xs font-bold text-rose-600">{errors.demo_url}</p>}
                                            </div>
                                        )}

                                        <div className="flex flex-col gap-1">
                                            <label htmlFor={`appeal-stack-${submission.id}`} className="text-xs font-extrabold uppercase">
                                                Stack utilizada
                                            </label>
                                            <input
                                                id={`appeal-stack-${submission.id}`}
                                                type="text"
                                                className="nb-input"
                                                value={form.data.tech_stack}
                                                onChange={(e) => form.setData('tech_stack', e.target.value)}
                                            />
                                            {errors.tech_stack && <p className="text-xs font-bold text-rose-600">{errors.tech_stack}</p>}
                                        </div>
                                    </div>
                                </div>
                            )}

                            <div className="flex flex-wrap items-center gap-2">
                                <button type="submit" disabled={form.processing} className="nb-btn nb-btn-primary px-3 py-1.5 text-xs">
                                    <Send className="size-3.5" />
                                    {form.processing ? 'Enviando recurso...' : 'Enviar recurso'}
                                </button>
                                <button
                                    type="button"
                                    disabled={form.processing}
                                    onClick={() => setFormOpen(false)}
                                    className="nb-btn nb-btn-secondary px-3 py-1.5 text-xs"
                                >
                                    Cancelar
                                </button>
                            </div>
                        </form>
                    )}
                </div>
            )}

            {/* Trilha de auditoria */}
            {showTimeline && events.length > 0 && <HomologationTimeline events={events} />}
        </div>
    );
}
