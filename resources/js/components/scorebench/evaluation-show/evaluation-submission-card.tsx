import { type EvaluationSubmissionSummary } from '@/components/scorebench/evaluation-show/types';
import { formatDateTime, formatFileSize } from '@/lib/scorebench';
import { type FileAttachment } from '@/types/scorebench';
import { Link } from '@inertiajs/react';
import { Code2, Download, ExternalLink, EyeOff, FileArchive, FileText, Globe, Paperclip, User } from 'lucide-react';

interface EvaluationSubmissionCardProps {
    submission: EvaluationSubmissionSummary;
    briefing: FileAttachment | null;
    assignmentId: number;
    fromChallenge?: boolean;
}

export function EvaluationSubmissionCard({ submission, briefing, assignmentId, fromChallenge = false }: EvaluationSubmissionCardProps) {
    const archiveSize = formatFileSize(submission.archive?.size ?? null);
    const briefingSize = formatFileSize(briefing?.size ?? null);

    return (
        <section className="nb-card flex flex-col gap-4 p-5 lg:col-span-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                    <FileText className="size-4" />
                    <h2 className="text-base font-black uppercase">Entrega do candidato</h2>
                </div>
                {submission.is_blind && (
                    <span className="nb-badge bg-sky-200 text-neutral-950">
                        <EyeOff className="size-3" />
                        Cega
                    </span>
                )}
            </div>

            <div className="nb-card-muted flex items-center gap-2.5 p-3">
                {submission.is_blind ? <EyeOff className="size-4 shrink-0" /> : <User className="size-4 shrink-0" />}
                <div className="min-w-0">
                    <p className="text-[11px] font-extrabold uppercase opacity-70">
                        {submission.is_blind ? 'Identidade oculta (Blind Review)' : 'Candidato'}
                    </p>
                    <p className="truncate text-sm font-bold">{submission.candidate_name}</p>
                    <p className="text-xs opacity-75">Enviada em {formatDateTime(submission.submitted_at)}</p>
                </div>
            </div>

            {submission.tech_stack && (
                <div className="flex flex-col gap-1.5">
                    <p className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase opacity-70">
                        <Code2 className="size-3.5" />
                        Stack utilizada
                    </p>
                    <p className="w-fit rounded-sm border-2 border-black bg-[#fbf8f2] px-2 py-0.5 font-mono text-xs font-bold text-neutral-950 dark:border-neutral-600 dark:bg-neutral-800 dark:text-neutral-100">
                        {submission.tech_stack}
                    </p>
                </div>
            )}

            <div className="flex flex-col gap-1.5">
                <p className="text-xs font-extrabold uppercase opacity-70">Repositório</p>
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
                    <p className="text-sm opacity-75">Nenhum repositório informado</p>
                )}
            </div>

            {submission.demo_url && (
                <div className="flex flex-col gap-1.5">
                    <p className="text-xs font-extrabold uppercase opacity-70">Demonstração/Swagger</p>
                    <a
                        href={submission.demo_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="nb-code max-w-full gap-2 underline hover:bg-sky-200 hover:text-black"
                    >
                        <Globe className="size-3.5 shrink-0" />
                        <span className="truncate">{submission.demo_url}</span>
                    </a>
                </div>
            )}

            {submission.archive && (
                <div className="flex flex-col gap-1.5">
                    <p className="text-xs font-extrabold uppercase opacity-70">Arquivo da entrega</p>
                    <a href={submission.archive.download_url} className="nb-card-interactive flex items-center justify-between gap-2 px-3 py-2.5">
                        <div className="flex min-w-0 items-center gap-2">
                            <FileArchive className="size-4 shrink-0" />
                            <div className="min-w-0">
                                <p className="truncate text-xs font-black">{submission.archive.name}</p>
                                {archiveSize && <p className="font-mono text-[11px] opacity-70">{archiveSize}</p>}
                            </div>
                        </div>
                        <span className="inline-flex shrink-0 items-center gap-1 text-xs font-extrabold uppercase underline">
                            <Download className="size-3.5" />
                            .zip
                        </span>
                    </a>
                </div>
            )}

            {briefing && (
                <div className="flex flex-col gap-1.5">
                    <p className="text-xs font-extrabold uppercase opacity-70">Especificação do desafio</p>
                    <a href={briefing.download_url} className="nb-card-interactive flex items-center justify-between gap-2 px-3 py-2.5">
                        <div className="flex min-w-0 items-center gap-2">
                            <Paperclip className="size-4 shrink-0" />
                            <div className="min-w-0">
                                <p className="truncate text-xs font-black">{briefing.name}</p>
                                {briefingSize && <p className="font-mono text-[11px] opacity-70">{briefingSize}</p>}
                            </div>
                        </div>
                        <span className="inline-flex shrink-0 items-center gap-1 text-xs font-extrabold uppercase underline">
                            <Download className="size-3.5" />
                            Edital
                        </span>
                    </a>
                </div>
            )}

            <div className="flex flex-col gap-1.5">
                <p className="text-xs font-extrabold uppercase opacity-70">Observações</p>
                {submission.notes ? (
                    <div className="nb-card-muted p-3.5 text-sm leading-relaxed whitespace-pre-wrap">{submission.notes}</div>
                ) : (
                    <p className="text-sm opacity-75">Sem observações adicionais</p>
                )}
            </div>

            <Link
                href={
                    fromChallenge
                        ? `/submissions/${submission.id}?assignment=${assignmentId}&from=challenge`
                        : `/submissions/${submission.id}?assignment=${assignmentId}`
                }
                className="nb-btn nb-btn-secondary mt-auto"
            >
                Abrir página da submissão
            </Link>
        </section>
    );
}
