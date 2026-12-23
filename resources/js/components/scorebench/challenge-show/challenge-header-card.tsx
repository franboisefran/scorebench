import { FormulaPill } from '@/components/scorebench/formula-pill';
import { ChallengeStatusBadge } from '@/components/scorebench/status-badge';
import { formatDateTime, formatFileSize } from '@/lib/scorebench';
import { type ChallengeDetail, type ChallengePermissions } from '@/types/scorebench';
import { Link, router } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowLeft,
    CalendarClock,
    Copy,
    Download,
    ExternalLink,
    EyeOff,
    GitBranch,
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

    return (
        <div className="nb-card overflow-hidden p-0">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-black bg-[#fbf8f2] px-5 py-2 dark:border-neutral-700 dark:bg-neutral-900">
                <span className="font-mono text-[11px] font-black tracking-widest uppercase opacity-75">SCOREBENCH // DETALHE DO DESAFIO</span>
                <span className="font-mono text-[11px] font-bold opacity-60">/{challenge.slug}</span>
            </div>

            <div className="flex flex-col gap-4 p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="flex flex-col gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                            <ChallengeStatusBadge status={challenge.status} label={challenge.status_label} />
                            {challenge.track && <span className="nb-badge bg-amber-200">{challenge.track}</span>}
                            {challenge.difficulty_label && <span className="nb-badge bg-sky-200">{challenge.difficulty_label}</span>}
                            {challenge.blind_review && (
                                <span className="nb-badge bg-violet-200">
                                    <EyeOff className="size-3" />
                                    Avaliação cega
                                </span>
                            )}
                            {challenge.passing_score !== null && (
                                <span className="nb-badge bg-emerald-200">
                                    <Scale className="size-3" />
                                    Corte: {challenge.passing_score.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                </span>
                            )}
                            {permissions.canUpdate && challenge.divergence_threshold !== null && (
                                <span className="nb-badge bg-orange-200">
                                    <AlertTriangle className="size-3" />
                                    Divergência ≥ {challenge.divergence_threshold.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                </span>
                            )}
                            {challenge.creator && <span className="text-xs font-bold opacity-70">Criado por {challenge.creator.name}</span>}
                        </div>
                        <h1 className="text-2xl font-black tracking-tight sm:text-3xl">{challenge.title}</h1>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <Link href="/challenges" className="nb-btn nb-btn-secondary">
                            <ArrowLeft className="size-4" />
                            Voltar
                        </Link>

                        {permissions.canClone && (
                            <button type="button" disabled={cloning} onClick={handleClone} className="nb-btn nb-btn-secondary">
                                <Copy className="size-4" />
                                {cloning ? 'Clonando...' : 'Clonar'}
                            </button>
                        )}

                        {permissions.canUpdate && challenge.status !== 'closed' && (
                            <Link href={`/challenges/${challenge.slug}/edit`} className="nb-btn nb-btn-secondary">
                                <Pencil className="size-4" />
                                Editar
                            </Link>
                        )}

                        {permissions.canViewRanking && (
                            <Link href={`/challenges/${challenge.slug}/ranking`} className="nb-btn nb-btn-primary">
                                <Trophy className="size-4" />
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
                                className="rounded-sm border-2 border-black bg-[#fbf8f2] px-2 py-0.5 font-mono text-xs font-bold text-neutral-950 dark:border-neutral-600 dark:bg-neutral-800 dark:text-neutral-100"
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
                            <div className="flex size-9 shrink-0 items-center justify-center rounded-sm border-2 border-black bg-amber-300 text-neutral-950">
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

                <div className="flex flex-wrap items-center gap-3 border-t border-black/15 pt-3 dark:border-white/15">
                    <span className="text-xs font-extrabold uppercase opacity-75">Fórmula:</span>
                    <FormulaPill formula={challenge.formula} />
                </div>
            </div>
        </div>
    );
}
