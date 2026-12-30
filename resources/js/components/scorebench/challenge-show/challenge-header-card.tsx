import { ChallengeExportsMenu } from '@/components/scorebench/challenge-show/challenge-exports-menu';
import { FormulaPill } from '@/components/scorebench/formula-pill';
import { ChallengeStatusBadge } from '@/components/scorebench/status-badge';
import { formatDateTime, formatFileSize } from '@/lib/scorebench';
import { type ChallengeDetail, type ChallengePermissions } from '@/types/scorebench';
import { Link, router } from '@inertiajs/react';
import {
    AlertTriangle,
    CalendarClock,
    Copy,
    Download,
    ExternalLink,
    EyeOff,
    GitBranch,
    History,
    Paperclip,
    Pencil,
    Scale,
    Send,
    Trophy,
} from 'lucide-react';
import { useState } from 'react';

interface ChallengeHeaderCardProps {
    challenge: ChallengeDetail;
    permissions: ChallengePermissions;
}

export function ChallengeHeaderCard({ challenge, permissions }: ChallengeHeaderCardProps) {
    const [cloning, setCloning] = useState(false);
    const briefingSize = formatFileSize(challenge.briefing?.size ?? null);

    function handleClone(): void {
        router.post(
            `/challenges/${challenge.slug}/clone`,
            {},
            {
                onStart: () => setCloning(true),
                onFinish: () => setCloning(false),
            },
        );
    }

    const showDivergenceTag = permissions.canUpdate && challenge.divergence_threshold !== null;
    const hasTagsRow = Boolean(
        challenge.track || challenge.difficulty_label || challenge.passing_score !== null || challenge.blind_review || showDivergenceTag,
    );

    return (
        <div className="nb-card p-0">
            <div className="nb-topbar rounded-t-[inherit]">
                <span className="font-mono text-[11px] font-black tracking-widest uppercase opacity-75">SCOREBENCH // DETALHE DO DESAFIO</span>
                <span className="font-mono text-[11px] font-bold opacity-60">/{challenge.slug}</span>
            </div>

            <div className="flex flex-col gap-4 p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="flex min-w-0 flex-1 flex-col gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                            <ChallengeStatusBadge status={challenge.status} label={challenge.status_label} />

                            {challenge.creator && <span className="text-xs font-semibold opacity-65">por {challenge.creator.name}</span>}

                            {challenge.status === 'closed' && challenge.closed_at && (
                                <span className="font-mono text-xs font-bold opacity-65">• Encerrado em {formatDateTime(challenge.closed_at)}</span>
                            )}
                        </div>

                        <h1 className="text-2xl font-black tracking-tight sm:text-3xl">{challenge.title}</h1>

                        {hasTagsRow && (
                            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                                {challenge.track && (
                                    <span className="rounded-sm border border-black/35 bg-[#faf7f0] px-2 py-0.5 text-[11px] font-bold text-neutral-950 uppercase dark:border-neutral-600 dark:bg-neutral-800 dark:text-neutral-100">
                                        {challenge.track}
                                    </span>
                                )}
                                {challenge.difficulty_label && (
                                    <span className="rounded-sm border border-black/35 bg-[#faf7f0] px-2 py-0.5 text-[11px] font-bold text-neutral-950 uppercase dark:border-neutral-600 dark:bg-neutral-800 dark:text-neutral-100">
                                        {challenge.difficulty_label}
                                    </span>
                                )}
                                {challenge.passing_score !== null && (
                                    <span className="inline-flex items-center gap-1 rounded-sm border border-black/35 bg-[#faf7f0] px-2 py-0.5 font-mono text-[11px] font-bold text-neutral-950 dark:border-neutral-600 dark:bg-neutral-800 dark:text-neutral-100">
                                        <Scale className="size-3 opacity-75" />
                                        Corte: {challenge.passing_score.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                    </span>
                                )}
                                {challenge.blind_review && (
                                    <span className="inline-flex items-center gap-1 rounded-sm border border-black/45 bg-sky-100 px-2 py-0.5 text-[11px] font-bold text-neutral-950 uppercase">
                                        <EyeOff className="size-3" />
                                        Avaliação cega
                                    </span>
                                )}
                                {showDivergenceTag && challenge.divergence_threshold !== null && (
                                    <span className="inline-flex items-center gap-1 rounded-sm border border-black/45 bg-amber-100 px-2 py-0.5 font-mono text-[11px] font-bold text-neutral-950">
                                        <AlertTriangle className="size-3" />
                                        Divergência ≥ {challenge.divergence_threshold.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                    </span>
                                )}
                            </div>
                        )}
                    </div>

                    <div className="ml-auto flex shrink-0 flex-wrap items-center justify-end gap-2">
                        {permissions.canUpdate && (
                            <ChallengeExportsMenu slug={challenge.slug} isBlindActive={challenge.blind_review && challenge.status !== 'closed'} />
                        )}

                        {permissions.canViewAudit && (
                            <Link href={`/challenges/${challenge.slug}/audit`} className="nb-btn nb-btn-secondary text-xs">
                                <History className="size-3.5" />
                                Auditoria
                            </Link>
                        )}

                        {permissions.canClone && (
                            <button type="button" disabled={cloning} onClick={handleClone} className="nb-btn nb-btn-secondary text-xs">
                                <Copy className="size-3.5" />
                                {cloning ? 'Clonando...' : 'Clonar'}
                            </button>
                        )}

                        {permissions.canUpdate && challenge.status !== 'closed' && (
                            <Link href={`/challenges/${challenge.slug}/edit`} className="nb-btn nb-btn-secondary text-xs">
                                <Pencil className="size-3.5" />
                                Editar
                            </Link>
                        )}

                        {permissions.canViewRanking && (
                            <Link href={`/challenges/${challenge.slug}/ranking`} className="nb-btn nb-btn-primary text-xs">
                                <Trophy className="size-3.5" />
                                Ver ranking
                            </Link>
                        )}
                    </div>
                </div>

                {challenge.description && <p className="text-sm leading-relaxed opacity-85">{challenge.description}</p>}

                {challenge.allowed_languages.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-extrabold uppercase opacity-70">Stack permitida:</span>
                        {challenge.allowed_languages.map((language) => (
                            <span
                                key={language}
                                className="rounded-sm border border-black/40 bg-[#faf7f0] px-2 py-0.5 font-mono text-xs font-bold text-neutral-950 dark:border-neutral-600 dark:bg-neutral-800 dark:text-neutral-100"
                            >
                                {language}
                            </span>
                        ))}
                    </div>
                )}

                <div className="grid gap-3 border-t border-black/15 pt-3 sm:grid-cols-2 lg:grid-cols-3 dark:border-white/15">
                    <div className="nb-card-muted flex items-center gap-2.5 px-3.5 py-2.5">
                        <CalendarClock className="size-4 shrink-0" />
                        <div className="min-w-0">
                            <p className="text-[11px] font-extrabold uppercase opacity-70">Prazo de submissão</p>
                            {challenge.submission_deadline ? (
                                <p className={`text-xs font-black ${challenge.is_past_deadline ? 'text-rose-600' : ''}`}>
                                    {formatDateTime(challenge.submission_deadline)}
                                    {challenge.is_past_deadline ? ' (encerrado)' : ''}
                                </p>
                            ) : (
                                <p className="text-xs font-bold opacity-75">Sem prazo definido</p>
                            )}
                        </div>
                    </div>

                    <div className="nb-card-muted flex items-center gap-2.5 px-3.5 py-2.5">
                        <Send className="size-4 shrink-0" />
                        <div className="min-w-0">
                            <p className="text-[11px] font-extrabold uppercase opacity-70">Formato de entrega</p>
                            <p className="truncate text-xs font-black">{challenge.submission_format_label}</p>
                        </div>
                    </div>

                    {challenge.starter_url && (
                        <a
                            href={challenge.starter_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="nb-card-interactive flex items-center justify-between gap-2 px-3.5 py-2.5"
                        >
                            <div className="flex min-w-0 items-center gap-2.5">
                                <GitBranch className="size-4 shrink-0" />
                                <div className="min-w-0">
                                    <p className="text-[11px] font-extrabold uppercase opacity-70">Repositório base</p>
                                    <p className="truncate text-xs font-black underline">Abrir material</p>
                                </div>
                            </div>
                            <ExternalLink className="size-3.5 shrink-0" />
                        </a>
                    )}
                </div>

                {challenge.briefing && (
                    <a href={challenge.briefing.download_url} className="nb-card-interactive flex items-center justify-between gap-3 px-4 py-3">
                        <div className="flex min-w-0 items-center gap-3">
                            <div className="flex size-9 shrink-0 items-center justify-center rounded-sm border-2 border-black bg-[#faf7f0] text-neutral-950">
                                <Paperclip className="size-4" />
                            </div>
                            <div className="min-w-0">
                                <p className="text-[11px] font-extrabold uppercase opacity-70">Especificação técnica</p>
                                <p className="truncate text-sm font-black">{challenge.briefing.name}</p>
                            </div>
                        </div>
                        <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-extrabold uppercase underline">
                            <Download className="size-3.5" />
                            Baixar{briefingSize ? ` (${briefingSize})` : ''}
                        </span>
                    </a>
                )}

                {challenge.status === 'closed' && (challenge.closure_reason || challenge.closure_document) && (
                    <div className="nb-card-muted flex flex-col gap-2.5 bg-rose-50/90 p-4 text-neutral-950 dark:bg-rose-950/30 dark:text-neutral-100">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase">
                                <AlertTriangle className="size-3.5 text-rose-600" />
                                Registro de encerramento
                            </span>
                            {challenge.closed_at && (
                                <span className="font-mono text-[11px] font-bold opacity-70">{formatDateTime(challenge.closed_at)}</span>
                            )}
                        </div>

                        {challenge.closure_reason && <p className="text-xs leading-relaxed font-semibold">{challenge.closure_reason}</p>}

                        {challenge.closure_document && (
                            <a
                                href={challenge.closure_document.download_url}
                                className="inline-flex w-fit items-center gap-1.5 text-xs font-extrabold underline"
                            >
                                <Download className="size-3.5" />
                                Baixar documento comprobatório ({challenge.closure_document.name})
                            </a>
                        )}
                    </div>
                )}

                <div className="flex flex-wrap items-center gap-3 border-t border-black/15 pt-3 dark:border-white/15">
                    <span className="text-xs font-extrabold uppercase opacity-75">Fórmula:</span>
                    <FormulaPill formula={challenge.formula} />
                </div>
            </div>
        </div>
    );
}
