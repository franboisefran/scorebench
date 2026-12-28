import { SubmissionConfirmModal } from '@/components/scorebench/challenge-show/submission-confirm-modal';
import { AppealStatusBadge, HomologationStatusBadge } from '@/components/scorebench/status-badge';
import { formatDateTime, formatFileSize } from '@/lib/scorebench';
import { type SharedData } from '@/types';
import { type ChallengeDetail, type ChallengeEnrollmentSummary, type ChallengePermissions, type SubmissionSummary } from '@/types/scorebench';
import { Link, router, useForm, usePage } from '@inertiajs/react';
import {
    AlertTriangle,
    Award,
    Bell,
    CheckCircle2,
    Clock,
    ExternalLink,
    EyeOff,
    FileArchive,
    FileCheck2,
    Gavel,
    Send,
    ShieldAlert,
    Trash2,
    Upload,
    UserCheck,
    UserMinus,
    UserPlus,
} from 'lucide-react';
import { type SubmitEvent, useRef, useState } from 'react';

interface ChallengeSubmissionPanelProps {
    challenge: ChallengeDetail;
    mySubmission: SubmissionSummary | null;
    myEnrollment?: ChallengeEnrollmentSummary | null;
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

const IGNORED_NAME_CONNECTORS = new Set(['das', 'dos', 'del', 'van', 'von']);

export function ChallengeSubmissionPanel({ challenge, mySubmission, myEnrollment = null, permissions }: ChallengeSubmissionPanelProps) {
    const { auth, errors: pageErrors } = usePage<SharedData & { errors?: Record<string, string> }>().props;
    const archiveInputRef = useRef<HTMLInputElement>(null);
    const [confirmOpen, setConfirmOpen] = useState(false);
    const [enrolling, setEnrolling] = useState(false);
    const [cancelingEnrollment, setCancelingEnrollment] = useState(false);

    const form = useForm<SubmissionFormData>({
        title: '',
        repository_url: '',
        tech_stack: '',
        demo_url: '',
        archive: null,
        notes: '',
    });

    const errors = form.errors as Record<string, string | undefined>;
    const allowsRepository = !challenge.blind_review && (challenge.submission_format === 'repository' || challenge.submission_format === 'both');
    const allowsDemoUrl = !challenge.blind_review;
    const allowsArchive = challenge.submission_format === 'archive' || challenge.submission_format === 'both';
    const requiresRepository = challenge.submission_format === 'repository';
    const requiresArchive = challenge.submission_format === 'archive';

    const candidateNameTokens = (auth.user?.name ?? '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .split(/\s+/)
        .filter((token) => token.length >= 3 && !IGNORED_NAME_CONNECTORS.has(token));

    const normalizedSubmissionText = `${form.data.title} ${form.data.notes}`
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();

    const possibleIdentityLeak =
        challenge.blind_review &&
        candidateNameTokens.some((token) => new RegExp(`\\b${token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(normalizedSubmissionText));

    function clearArchive(): void {
        form.setData('archive', null);
        if (archiveInputRef.current) {
            archiveInputRef.current.value = '';
        }
    }

    function handleEnroll(): void {
        router.post(
            `/challenges/${challenge.slug}/enrollment`,
            {},
            {
                preserveScroll: true,
                onStart: () => setEnrolling(true),
                onFinish: () => setEnrolling(false),
            },
        );
    }

    function handleCancelEnrollment(): void {
        router.delete(`/challenges/${challenge.slug}/enrollment`, {
            preserveScroll: true,
            onStart: () => setCancelingEnrollment(true),
            onFinish: () => setCancelingEnrollment(false),
        });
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

    const homologationStatus = mySubmission?.homologation_status;
    const appealStatus = mySubmission?.appeal_status ?? 'none';

    return (
        <>
            {mySubmission && (
                <section className="nb-card flex flex-col gap-3 p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                            <FileCheck2 className="size-4" />
                            <h2 className="text-base font-black uppercase">Sua submissão</h2>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                            {homologationStatus ? (
                                <HomologationStatusBadge
                                    status={homologationStatus}
                                    label={mySubmission.homologation_status_label ?? homologationStatus}
                                />
                            ) : (
                                <span className="nb-badge bg-emerald-200">Enviada</span>
                            )}
                            {appealStatus !== 'none' && (
                                <AppealStatusBadge status={appealStatus} label={mySubmission.appeal_status_label ?? appealStatus} />
                            )}
                        </div>
                    </div>

                    <p className="text-base font-bold">{mySubmission.title}</p>
                    <p className="text-xs opacity-75">Enviada em {formatDateTime(mySubmission.submitted_at)}</p>

                    {homologationStatus === 'rejected' && mySubmission.homologation_notes && (
                        <div className="nb-card-muted bg-rose-100 p-3 text-xs font-semibold text-neutral-950">
                            <strong>Motivo do indeferimento:</strong> {mySubmission.homologation_notes}
                        </div>
                    )}

                    {mySubmission.can_submit_appeal && (
                        <div className="nb-card-muted flex flex-col gap-1.5 bg-amber-100 p-3 text-xs text-neutral-950">
                            <p className="inline-flex items-center gap-1.5 font-black uppercase">
                                <Gavel className="size-3.5 shrink-0" />
                                {mySubmission.allow_resubmission ? 'Direito a recurso com ajuste' : 'Direito a recurso disponível'}
                            </p>
                            {mySubmission.appeal_deadline && (
                                <p className="inline-flex items-center gap-1 font-mono text-[11px] font-bold">
                                    <Clock className="size-3 shrink-0" />
                                    Até {formatDateTime(mySubmission.appeal_deadline)}
                                </p>
                            )}
                        </div>
                    )}

                    {appealStatus === 'pending' && (
                        <div className="nb-card-muted flex items-center gap-2 bg-amber-100 p-3 text-xs font-bold text-neutral-950">
                            <Clock className="size-4 shrink-0" />
                            <span>Seu recurso foi enviado e aguarda análise da coordenação</span>
                        </div>
                    )}

                    {homologationStatus === 'approved' && appealStatus === 'granted' && (
                        <div className="nb-card-muted flex items-center gap-2 bg-emerald-100 p-3 text-xs font-bold text-neutral-950">
                            <CheckCircle2 className="size-4 shrink-0" />
                            <span>Recurso deferido — sua submissão foi homologada</span>
                        </div>
                    )}

                    {homologationStatus === 'rejected' && appealStatus !== 'pending' && mySubmission.is_definitively_rejected && (
                        <div className="nb-card-muted flex items-center gap-2 bg-zinc-200 p-3 text-xs font-bold text-neutral-950">
                            <ShieldAlert className="size-4 shrink-0" />
                            <span>Indeferimento definitivo — não há mais possibilidade de recurso</span>
                        </div>
                    )}

                    {mySubmission.repository_url && (
                        <a
                            href={mySubmission.repository_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-xs font-bold underline"
                        >
                            <ExternalLink className="size-3.5 shrink-0" />
                            <span className="truncate">{mySubmission.repository_url}</span>
                        </a>
                    )}

                    <div className="mt-1 flex flex-wrap gap-2">
                        {mySubmission.can_submit_appeal && (
                            <Link href={`/submissions/${mySubmission.id}#recurso`} className="nb-btn nb-btn-primary">
                                <Gavel className="size-4" />
                                Interpor recurso
                            </Link>
                        )}

                        <Link href={`/submissions/${mySubmission.id}`} className="nb-btn nb-btn-secondary">
                            Ver detalhes da submissão
                        </Link>

                        {challenge.status === 'closed' && homologationStatus !== 'rejected' && (
                            <a href={`/submissions/${mySubmission.id}/certificate`} className="nb-btn nb-btn-primary">
                                <Award className="size-4" />
                                Baixar certificado
                            </a>
                        )}
                    </div>
                </section>
            )}

            {!mySubmission && challenge.status === 'open' && challenge.is_past_deadline && (
                <section className="nb-card flex items-start gap-3 bg-amber-100 p-5 text-neutral-950 dark:bg-amber-950/40 dark:text-amber-100">
                    <AlertTriangle className="mt-0.5 size-5 shrink-0" />
                    <div className="space-y-1">
                        <h2 className="text-sm font-black uppercase">Prazo de submissão encerrado</h2>
                        <p className="text-xs font-semibold opacity-85">
                            O prazo para inscrições e envio de entregas neste desafio encerrou em{' '}
                            {challenge.submission_deadline ? formatDateTime(challenge.submission_deadline) : 'data anterior'}
                        </p>
                    </div>
                </section>
            )}

            {!mySubmission && !myEnrollment && permissions.canEnroll && (
                <section className="nb-card flex flex-col gap-4 p-5">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                        <div className="space-y-1">
                            <div className="flex items-center gap-2">
                                <UserPlus className="size-4" />
                                <h2 className="text-base font-black uppercase">Participar deste desafio</h2>
                            </div>
                            <p className="text-xs leading-relaxed opacity-80">
                                Faça sua inscrição em um clique para liberar o envio da entrega e receber avisos automáticos caso haja retificações ou
                                prorrogações de prazo no edital
                            </p>
                        </div>

                        <button type="button" disabled={enrolling} onClick={handleEnroll} className="nb-btn nb-btn-primary shrink-0">
                            <UserPlus className="size-4" />
                            {enrolling ? 'Inscrevendo...' : 'Inscrever-se no desafio'}
                        </button>
                    </div>

                    {pageErrors?.enrollment && (
                        <div className="nb-card-muted bg-rose-200 p-3 text-xs font-bold text-neutral-950">{pageErrors.enrollment}</div>
                    )}

                    <div className="flex flex-wrap items-center gap-3 border-t border-black/15 pt-3 text-xs font-semibold opacity-75 dark:border-white/15">
                        <span className="inline-flex items-center gap-1.5">
                            <Bell className="size-3.5 shrink-0" />
                            Notificações de retificações por e-mail e no painel
                        </span>

                        {challenge.blind_review && (
                            <span className="inline-flex items-center gap-1.5">
                                <EyeOff className="size-3.5 shrink-0" />
                                Avaliação cega: entrega anônima em .zip
                            </span>
                        )}
                    </div>
                </section>
            )}

            {permissions.canSubmit && myEnrollment && (
                <section className="nb-card flex flex-col gap-4 p-5">
                    <div className="nb-card-muted flex flex-wrap items-center justify-between gap-2 bg-emerald-100 px-3.5 py-2.5 text-xs text-neutral-950">
                        <div className="flex items-center gap-2 font-bold">
                            <UserCheck className="size-4 shrink-0" />
                            <span>
                                Inscrição confirmada
                                {myEnrollment.enrolled_at ? ` em ${formatDateTime(myEnrollment.enrolled_at)}` : ''} — você será notificado sobre
                                retificações deste desafio
                            </span>
                        </div>

                        {permissions.canCancelEnrollment && (
                            <button
                                type="button"
                                disabled={cancelingEnrollment}
                                onClick={handleCancelEnrollment}
                                className="inline-flex cursor-pointer items-center gap-1 font-extrabold uppercase underline opacity-80 hover:opacity-100 disabled:opacity-40"
                            >
                                <UserMinus className="size-3.5" />
                                {cancelingEnrollment ? 'Cancelando...' : 'Cancelar inscrição'}
                            </button>
                        )}
                    </div>

                    {pageErrors?.enrollment && (
                        <div className="nb-card-muted bg-rose-200 p-3 text-xs font-bold text-neutral-950">{pageErrors.enrollment}</div>
                    )}

                    <div>
                        <div className="flex items-center gap-2">
                            <Send className="size-4" />
                            <h2 className="text-base font-black uppercase">Enviar submissão</h2>
                        </div>
                        {challenge.submission_format === 'both' && (
                            <p className="mt-1 text-xs opacity-75">Informe o link do repositório, anexe um arquivo .zip ou envie ambos</p>
                        )}
                    </div>

                    {challenge.blind_review && (
                        <div className="nb-card-muted flex items-start gap-2.5 bg-sky-100 p-3 text-xs text-neutral-950">
                            <EyeOff className="mt-0.5 size-4 shrink-0" />
                            <div className="space-y-0.5">
                                <p className="font-black uppercase">Avaliação cega ativada</p>
                                <p className="font-semibold opacity-85">
                                    Não inclua seu nome, e-mail ou identificadores pessoais no título da entrega, nas observações, em links ou dentro
                                    dos arquivos do .zip
                                </p>
                            </div>
                        </div>
                    )}

                    {errors.submission && <div className="nb-card-muted bg-rose-200 p-3 text-xs font-bold text-black">{errors.submission}</div>}

                    <form onSubmit={handleRequestConfirm} className="flex flex-col gap-4">
                        <div className="grid gap-4 md:grid-cols-2">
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
                                    Stack utilizada <span className="font-semibold normal-case opacity-60">(opcional)</span>
                                </label>
                                <input
                                    id="submission-stack"
                                    type="text"
                                    className="nb-input"
                                    value={form.data.tech_stack}
                                    onChange={(e) => form.setData('tech_stack', e.target.value)}
                                    placeholder="Ex.: PHP 8.3, Laravel 11, PostgreSQL, Docker"
                                />
                                {errors.tech_stack && <p className="text-xs font-bold text-rose-600">{errors.tech_stack}</p>}
                            </div>
                        </div>

                        <div className={allowsRepository ? 'grid gap-4 md:grid-cols-2' : 'flex flex-col gap-4'}>
                            {allowsRepository && (
                                <div className="flex flex-col gap-1">
                                    <label htmlFor="submission-repo" className="text-xs font-extrabold uppercase">
                                        URL do repositório{' '}
                                        {requiresRepository ? (
                                            <span className="text-rose-600">*</span>
                                        ) : (
                                            <span className="font-semibold normal-case opacity-60">(opcional se enviar .zip)</span>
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
                                    {errors.repository_url && <p className="text-xs font-bold text-rose-600">{errors.repository_url}</p>}
                                </div>
                            )}

                            {allowsDemoUrl && (
                                <div className="flex flex-col gap-1">
                                    <label htmlFor="submission-demo" className="text-xs font-extrabold uppercase">
                                        Link de demonstração/Swagger <span className="font-semibold normal-case opacity-60">(opcional)</span>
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
                            )}
                        </div>

                        {allowsArchive && (
                            <div className="flex flex-col gap-1">
                                <label htmlFor="submission-archive" className="text-xs font-extrabold uppercase">
                                    Arquivo da entrega (.zip até 20 MB){' '}
                                    {requiresArchive ? (
                                        <span className="text-rose-600">*</span>
                                    ) : (
                                        <span className="font-semibold normal-case opacity-60">(opcional se informar URL)</span>
                                    )}
                                </label>

                                {form.data.archive ? (
                                    <div className="nb-card-muted flex items-center justify-between gap-2 px-3 py-2">
                                        <div className="flex min-w-0 items-center gap-2">
                                            <FileArchive className="size-4 shrink-0" />
                                            <div className="min-w-0">
                                                <p className="truncate text-xs font-bold">{form.data.archive.name}</p>
                                                <p className="font-mono text-[11px] opacity-70">{formatFileSize(form.data.archive.size)}</p>
                                            </div>
                                        </div>
                                        <button type="button" onClick={clearArchive} className="nb-btn nb-btn-danger px-2 py-1 text-xs">
                                            <Trash2 className="size-3.5" />
                                        </button>
                                    </div>
                                ) : (
                                    <label
                                        htmlFor="submission-archive"
                                        className="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-md border-2 border-dashed border-black/35 bg-[#fbf8f2] px-3 py-4 text-center transition-colors hover:border-black dark:border-neutral-600 dark:bg-neutral-900/50"
                                    >
                                        <Upload className="size-4 opacity-75" />
                                        <span className="text-xs font-extrabold">Clique para anexar o projeto compactado (.zip)</span>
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

                        {possibleIdentityLeak && (
                            <div className="nb-card-muted flex items-start gap-2 bg-amber-100 p-3 text-xs font-semibold text-neutral-950">
                                <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                                <span>
                                    Encontramos parte do seu nome no título ou nas observações — como este desafio usa avaliação cega, vale remover
                                    para evitar identificação pela banca
                                </span>
                            </div>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                            <p className="text-xs font-semibold opacity-65">Envio único — você poderá revisar os dados antes de confirmar</p>
                            <button type="submit" disabled={form.processing} className="nb-btn nb-btn-primary">
                                <Send className="size-4" />
                                Enviar submissão
                            </button>
                        </div>
                    </form>
                </section>
            )}

            <SubmissionConfirmModal
                open={confirmOpen}
                processing={form.processing}
                summary={form.data}
                appealWindowHours={challenge.appeal_window_hours}
                onClose={() => setConfirmOpen(false)}
                onConfirm={handleConfirmSubmission}
            />
        </>
    );
}
