import { SubmissionConfirmModal } from '@/components/scorebench/challenge-show/submission-confirm-modal';
import { formatDateTime, formatFileSize } from '@/lib/scorebench';
import { type ChallengeDetail, type ChallengePermissions, type SubmissionSummary } from '@/types/scorebench';
import { Link, useForm } from '@inertiajs/react';
import { AlertTriangle, Award, ExternalLink, FileArchive, FileCheck2, Send, Trash2, Upload } from 'lucide-react';
import { type SubmitEvent, useRef, useState } from 'react';

interface ChallengeSubmissionPanelProps {
    challenge: ChallengeDetail;
    mySubmission: SubmissionSummary | null;
    permissions: ChallengePermissions;
}

type SubmissionFormData = {
    title: string;
    repository_url: string;
    tech_stack: string;
    demo_url: string;
    archive: File | null;
    notes: string;
};

export function ChallengeSubmissionPanel({ challenge, mySubmission, permissions }: ChallengeSubmissionPanelProps) {
    const archiveInputRef = useRef<HTMLInputElement>(null);
    const [confirmOpen, setConfirmOpen] = useState(false);

    const form = useForm<SubmissionFormData>({
        title: '',
        repository_url: '',
        tech_stack: '',
        demo_url: '',
        archive: null,
        notes: '',
    });

    const errors = form.errors as Record<string, string | undefined>;
    const allowsRepository = challenge.submission_format === 'repository' || challenge.submission_format === 'both';
    const allowsArchive = challenge.submission_format === 'archive' || challenge.submission_format === 'both';
    const requiresRepository = challenge.submission_format === 'repository';
    const requiresArchive = challenge.submission_format === 'archive';

    function clearArchive(): void {
        form.setData('archive', null);
        if (archiveInputRef.current) {
            archiveInputRef.current.value = '';
        }
    }

    function handleRequestConfirm(event: SubmitEvent<HTMLFormElement>): void {
        event.preventDefault();
        setConfirmOpen(true);
    }

    function handleConfirmSubmission(): void {
        form.post(`/challenges/${challenge.slug}/submissions`, {
            preserveScroll: true,
            onSuccess: () => setConfirmOpen(false),
            onError: () => setConfirmOpen(false),
        });
    }

    return (
        <>
            {mySubmission && (
                <section className="nb-card flex flex-col gap-3 p-5">
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                            <FileCheck2 className="size-4" />
                            <h2 className="text-base font-black uppercase">Sua submissão</h2>
                        </div>
                        <span className="nb-badge bg-emerald-300">Enviada</span>
                    </div>

                    <p className="text-base font-bold">{mySubmission.title}</p>
                    <p className="text-xs opacity-75">Enviada em {formatDateTime(mySubmission.submitted_at)}</p>

                    {mySubmission.repository_url && (
                        <a
                            href={mySubmission.repository_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-xs font-bold underline"
                        >
                            <ExternalLink className="size-3.5" />
                            {mySubmission.repository_url}
                        </a>
                    )}

                    <div className="mt-1 flex flex-wrap gap-2">
                        <Link href={`/submissions/${mySubmission.id}`} className="nb-btn nb-btn-secondary">
                            Ver detalhes da submissão
                        </Link>

                        {challenge.status === 'closed' && (
                            <a
                                href={`/submissions/${mySubmission.id}/certificate`}
                                className="nb-btn nb-btn-primary"
                            >
                                <Award className="size-4" />
                                Baixar certificado
                            </a>
                        )}
                    </div>
                </section>
            )}

            {!permissions.canSubmit &&
                !mySubmission &&
                challenge.status === 'open' &&
                challenge.is_past_deadline && (
                    <section className="nb-card flex items-start gap-3 bg-amber-100 p-5 text-neutral-950 dark:bg-amber-950/40 dark:text-amber-100">
                        <AlertTriangle className="mt-0.5 size-5 shrink-0" />
                        <div className="space-y-1">
                            <h2 className="text-sm font-black uppercase">Prazo de submissão encerrado</h2>
                            <p className="text-xs font-semibold opacity-85">
                                O prazo para envio de entregas neste desafio encerrou em{' '}
                                {challenge.submission_deadline
                                    ? formatDateTime(challenge.submission_deadline)
                                    : 'data anterior'}
                            </p>
                        </div>
                    </section>
                )}

            {permissions.canSubmit && (
                <section className="nb-card flex flex-col gap-4 p-5">
                    <div>
                        <div className="flex items-center gap-2">
                            <Send className="size-4" />
                            <h2 className="text-base font-black uppercase">Enviar submissão</h2>
                        </div>
                        {challenge.submission_format === 'both' && (
                            <p className="mt-1 text-xs opacity-75">
                                Informe o link do repositório, anexe um arquivo .zip ou envie ambos
                            </p>
                        )}
                    </div>

                    {errors.submission && (
                        <div className="nb-card-muted bg-rose-200 p-3 text-xs font-bold text-black">
                            {errors.submission}
                        </div>
                    )}

                    <form onSubmit={handleRequestConfirm} className="flex flex-col gap-3">
                        <div className="flex flex-col gap-1">
                            <label htmlFor="submission-title" className="text-xs font-extrabold uppercase">
                                Título da entrega <span className="text-rose-600">*</span>
                            </label>
                            <input
                                id="submission-title"
                                type="text"
                                className="nb-input"
                                value={form.data.title}
                                onChange={(e) => form.setData('title', e.target.value)}
                                placeholder="Ex.: API de Agendamento em Laravel + Docker"
                                required
                            />
                            {errors.title && <p className="text-xs font-bold text-rose-600">{errors.title}</p>}
                        </div>

                        <div className="flex flex-col gap-1">
                            <label htmlFor="submission-stack" className="text-xs font-extrabold uppercase">
                                Stack utilizada{' '}
                                <span className="font-semibold normal-case opacity-60">(opcional)</span>
                            </label>
                            <input
                                id="submission-stack"
                                type="text"
                                className="nb-input"
                                value={form.data.tech_stack}
                                onChange={(e) => form.setData('tech_stack', e.target.value)}
                                placeholder="Ex.: PHP 8.3, Laravel 11, PostgreSQL, Docker"
                            />
                            {errors.tech_stack && (
                                <p className="text-xs font-bold text-rose-600">{errors.tech_stack}</p>
                            )}
                        </div>

                        {allowsRepository && (
                            <div className="flex flex-col gap-1">
                                <label htmlFor="submission-repo" className="text-xs font-extrabold uppercase">
                                    URL do repositório{' '}
                                    {requiresRepository ? (
                                        <span className="text-rose-600">*</span>
                                    ) : (
                                        <span className="font-semibold normal-case opacity-60">
                                            (opcional se enviar .zip)
                                        </span>
                                    )}
                                </label>
                                <input
                                    id="submission-repo"
                                    type="url"
                                    className="nb-input"
                                    value={form.data.repository_url}
                                    onChange={(e) => form.setData('repository_url', e.target.value)}
                                    placeholder="https://github.com/..."
                                    required={requiresRepository}
                                />
                                {errors.repository_url && (
                                    <p className="text-xs font-bold text-rose-600">{errors.repository_url}</p>
                                )}
                            </div>
                        )}

                        {allowsArchive && (
                            <div className="flex flex-col gap-1">
                                <label htmlFor="submission-archive" className="text-xs font-extrabold uppercase">
                                    Arquivo da entrega (.zip até 25 MB){' '}
                                    {requiresArchive ? (
                                        <span className="text-rose-600">*</span>
                                    ) : (
                                        <span className="font-semibold normal-case opacity-60">
                                            (opcional se informar URL)
                                        </span>
                                    )}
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
                                        <button
                                            type="button"
                                            onClick={clearArchive}
                                            className="nb-btn nb-btn-danger px-2 py-1 text-xs"
                                        >
                                            <Trash2 className="size-3.5" />
                                        </button>
                                    </div>
                                ) : (
                                    <label
                                        htmlFor="submission-archive"
                                        className="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-md border-2 border-dashed border-black/35 bg-[#fbf8f2] px-3 py-4 text-center transition-colors hover:border-black dark:border-neutral-600 dark:bg-neutral-900/50"
                                    >
                                        <Upload className="size-4 opacity-75" />
                                        <span className="text-xs font-extrabold">
                                            Clique para anexar o projeto compactado (.zip)
                                        </span>
                                    </label>
                                )}

                                <input
                                    ref={archiveInputRef}
                                    id="submission-archive"
                                    type="file"
                                    accept=".zip,application/zip"
                                    className="hidden"
                                    onChange={(e) => form.setData('archive', e.target.files?.[0] ?? null)}
                                />
                                {errors.archive && <p className="text-xs font-bold text-rose-600">{errors.archive}</p>}
                            </div>
                        )}

                        <div className="flex flex-col gap-1">
                            <label htmlFor="submission-demo" className="text-xs font-extrabold uppercase">
                                Link de demonstração/Swagger{' '}
                                <span className="font-semibold normal-case opacity-60">(opcional)</span>
                            </label>
                            <input
                                id="submission-demo"
                                type="url"
                                className="nb-input"
                                value={form.data.demo_url}
                                onChange={(e) => form.setData('demo_url', e.target.value)}
                                placeholder="https://..."
                            />
                            {errors.demo_url && <p className="text-xs font-bold text-rose-600">{errors.demo_url}</p>}
                        </div>

                        <div className="flex flex-col gap-1">
                            <label htmlFor="submission-notes" className="text-xs font-extrabold uppercase">
                                Observações <span className="font-semibold normal-case opacity-60">(opcional)</span>
                            </label>
                            <textarea
                                id="submission-notes"
                                rows={3}
                                className="nb-input"
                                value={form.data.notes}
                                onChange={(e) => form.setData('notes', e.target.value)}
                                placeholder="Decisões técnicas, instruções de execução ou pontos de atenção para a banca..."
                            />
                            {errors.notes && <p className="text-xs font-bold text-rose-600">{errors.notes}</p>}
                        </div>

                        <button type="submit" disabled={form.processing} className="nb-btn nb-btn-primary mt-1">
                            <Send className="size-4" />
                            Enviar submissão
                        </button>

                        <p className="text-center text-[11px] font-semibold opacity-65">
                            Envio único — você poderá revisar os dados antes de confirmar
                        </p>
                    </form>
                </section>
            )}

            <SubmissionConfirmModal
                open={confirmOpen}
                processing={form.processing}
                summary={form.data}
                onClose={() => setConfirmOpen(false)}
                onConfirm={handleConfirmSubmission}
            />
        </>
    );
}