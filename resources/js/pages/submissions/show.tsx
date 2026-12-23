import { ChallengeStatusBadge } from '@/components/scorebench/status-badge';
import AppLayout from '@/layouts/app-layout';
import { formatDateTime, formatFileSize } from '@/lib/scorebench';
import { type BreadcrumbItem } from '@/types';
import { type HomologationStatus, type SubmissionDetail } from '@/types/scorebench';
import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, Calendar, Code2, Download, ExternalLink, EyeOff, FileArchive, FileText, Globe, Trophy, User } from 'lucide-react';

interface SubmissionShowProps {
    submission: SubmissionDetail;
}

const HOMOLOGATION_BADGE: Record<HomologationStatus, string> = {
    pending: 'bg-amber-300 text-neutral-950',
    approved: 'bg-emerald-300 text-neutral-950',
    rejected: 'bg-rose-300 text-neutral-950',
};

export default function SubmissionsShow({ submission }: SubmissionShowProps) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Desafios', href: '/challenges' },
        { title: submission.challenge.title, href: `/challenges/${submission.challenge.slug}` },
        { title: submission.title, href: `/submissions/${submission.id}` },
    ];

    const archiveSize = formatFileSize(submission.archive?.size ?? null);
    const homologationStatus = submission.homologation_status;

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={submission.title} />

            <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 p-4 md:p-6">
                {/* Cabeçalho editorial */}
                <div className="nb-card overflow-hidden p-0">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-black bg-[#fbf8f2] px-5 py-2 dark:border-neutral-700 dark:bg-neutral-900">
                        <span className="font-mono text-[11px] font-black tracking-widest uppercase opacity-75">
                            SCOREBENCH // DETALHE DA SUBMISSÃO
                        </span>
                        <span className="font-mono text-[11px] font-bold opacity-60">#{submission.id}</span>
                    </div>

                    <div className="flex flex-col gap-4 p-5">
                        <div className="flex flex-wrap items-start justify-between gap-4">
                            <div className="flex flex-col gap-2">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="nb-badge bg-sky-300 text-neutral-950">Submissão #{submission.id}</span>
                                    <ChallengeStatusBadge status={submission.challenge.status} label={submission.challenge.status_label} />
                                    {homologationStatus && (
                                        <span className={`nb-badge ${HOMOLOGATION_BADGE[homologationStatus]}`}>
                                            {submission.homologation_status_label ?? homologationStatus}
                                        </span>
                                    )}
                                    {submission.is_blind && (
                                        <span className="nb-badge bg-violet-200 text-neutral-950">
                                            <EyeOff className="size-3" />
                                            Avaliação cega
                                        </span>
                                    )}
                                </div>
                                <h1 className="text-2xl font-black tracking-tight sm:text-3xl">{submission.title}</h1>
                            </div>

                            <Link href={`/challenges/${submission.challenge.slug}`} className="nb-btn nb-btn-secondary">
                                <ArrowLeft className="size-4" />
                                Voltar ao desafio
                            </Link>
                        </div>

                        {homologationStatus === 'rejected' && submission.homologation_notes && (
                            <div className="nb-card-muted bg-rose-100 p-3.5 text-sm font-semibold text-neutral-950">
                                <strong>Motivo do indeferimento:</strong> {submission.homologation_notes}
                            </div>
                        )}

                        <div className="grid gap-3 border-t border-black/15 pt-4 sm:grid-cols-3 dark:border-white/15">
                            <div className="nb-card-muted flex items-center gap-2.5 p-3">
                                <Trophy className="size-4 shrink-0" />
                                <div className="min-w-0">
                                    <p className="text-[11px] font-extrabold uppercase opacity-70">Desafio</p>
                                    <p className="truncate text-sm font-bold">{submission.challenge.title}</p>
                                </div>
                            </div>

                            <div className="nb-card-muted flex items-center gap-2.5 p-3">
                                {submission.is_blind ? <EyeOff className="size-4 shrink-0" /> : <User className="size-4 shrink-0" />}
                                <div className="min-w-0">
                                    <p className="text-[11px] font-extrabold uppercase opacity-70">
                                        {submission.is_blind ? 'Identidade oculta' : 'Candidato'}
                                    </p>
                                    <p className="truncate text-sm font-bold">{submission.candidate.name}</p>
                                    {submission.candidate.email && <p className="truncate text-xs opacity-75">{submission.candidate.email}</p>}
                                </div>
                            </div>

                            <div className="nb-card-muted flex items-center gap-2.5 p-3">
                                <Calendar className="size-4 shrink-0" />
                                <div className="min-w-0">
                                    <p className="text-[11px] font-extrabold uppercase opacity-70">Enviada em</p>
                                    <p className="text-sm font-bold">{formatDateTime(submission.submitted_at)}</p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Conteúdo da entrega */}
                <section className="nb-card flex flex-col gap-5 p-5">
                    <div className="flex items-center gap-2">
                        <FileText className="size-4" />
                        <h2 className="text-base font-black uppercase">Conteúdo da entrega</h2>
                    </div>

                    {submission.tech_stack && (
                        <div className="flex flex-col gap-1.5">
                            <p className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase opacity-70">
                                <Code2 className="size-3.5" />
                                Stack utilizada
                            </p>
                            <p className="w-fit rounded-sm border-2 border-black bg-[#fbf8f2] px-2.5 py-1 font-mono text-xs font-bold text-neutral-950 dark:border-neutral-600 dark:bg-neutral-800 dark:text-neutral-100">
                                {submission.tech_stack}
                            </p>
                        </div>
                    )}

                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="flex flex-col gap-1.5">
                            <p className="text-xs font-extrabold uppercase opacity-70">Repositório Git</p>
                            {submission.repository_url ? (
                                <a
                                    href={submission.repository_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="nb-code max-w-full gap-2 underline hover:bg-amber-300 hover:text-black"
                                >
                                    <ExternalLink className="size-3.5 shrink-0" />
                                    <span className="truncate">{submission.repository_url}</span>
                                </a>
                            ) : (
                                <p className="text-sm opacity-75">Nenhum link de repositório informado</p>
                            )}
                        </div>

                        <div className="flex flex-col gap-1.5">
                            <p className="text-xs font-extrabold uppercase opacity-70">Demonstração/Swagger</p>
                            {submission.demo_url ? (
                                <a
                                    href={submission.demo_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="nb-code max-w-full gap-2 underline hover:bg-sky-200 hover:text-black"
                                >
                                    <Globe className="size-3.5 shrink-0" />
                                    <span className="truncate">{submission.demo_url}</span>
                                </a>
                            ) : (
                                <p className="text-sm opacity-75">Nenhum link de demonstração informado</p>
                            )}
                        </div>
                    </div>

                    {submission.archive && (
                        <div className="flex flex-col gap-1.5">
                            <p className="text-xs font-extrabold uppercase opacity-70">Arquivo anexado</p>
                            <a
                                href={submission.archive.download_url}
                                className="nb-card-interactive flex items-center justify-between gap-3 px-4 py-3"
                            >
                                <div className="flex min-w-0 items-center gap-3">
                                    <div className="flex size-9 shrink-0 items-center justify-center rounded-sm border-2 border-black bg-amber-300 text-neutral-950">
                                        <FileArchive className="size-4" />
                                    </div>
                                    <div className="min-w-0">
                                        <p className="truncate text-sm font-black">{submission.archive.name}</p>
                                        <p className="text-xs font-semibold opacity-70">Pacote .zip{archiveSize ? ` • ${archiveSize}` : ''}</p>
                                    </div>
                                </div>
                                <span className="inline-flex shrink-0 items-center gap-1 text-xs font-extrabold uppercase underline">
                                    <Download className="size-3.5" />
                                    Baixar
                                </span>
                            </a>
                        </div>
                    )}

                    <div className="flex flex-col gap-1.5">
                        <p className="text-xs font-extrabold uppercase opacity-70">Observações do candidato</p>
                        {submission.notes ? (
                            <div className="nb-card-muted p-4 text-sm leading-relaxed whitespace-pre-wrap">{submission.notes}</div>
                        ) : (
                            <p className="text-sm opacity-75">Nenhuma observação adicional registrada</p>
                        )}
                    </div>
                </section>
            </div>
        </AppLayout>
    );
}
