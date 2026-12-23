import { FormulaPill } from '@/components/scorebench/formula-pill';
import { ChallengeStatusBadge } from '@/components/scorebench/status-badge';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { type ChallengeStatus, type RankingRow } from '@/types/scorebench';
import { Head, Link } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowLeft,
    Award,
    CheckCircle2,
    ExternalLink,
    EyeOff,
    FileDown,
    FileSpreadsheet,
    Medal,
    Scale,
    Trophy,
    XCircle,
} from 'lucide-react';

interface RankingChallengeSummary {
    id: number;
    title: string;
    slug: string;
    formula: string;
    passing_score: number | null;
    blind_review: boolean;
    is_blind: boolean;
    divergence_threshold: number | null;
    show_divergence: boolean;
    status: ChallengeStatus;
    status_label: string;
    pdf_url: string;
    csv_url: string | null;
    criteria: Array<{
        id: number;
        name: string;
        key: string;
        sort_order: number;
    }>;
}

interface ChallengeRankingProps {
    challenge: RankingChallengeSummary;
    ranking: RankingRow[];
}

function formatScore(value: number | null): string {
    if (value === null) {
        return '—';
    }

    return Number(value.toFixed(4)).toLocaleString('pt-BR', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 4,
    });
}

function positionBadgeClass(position: number | null): string {
    if (position === 1) {
        return 'bg-amber-300 text-neutral-950';
    }
    if (position === 2) {
        return 'bg-zinc-200 text-neutral-950';
    }
    if (position === 3) {
        return 'bg-orange-300 text-neutral-950';
    }

    return 'bg-white text-neutral-950';
}

export default function ChallengesRanking({ challenge, ranking }: ChallengeRankingProps) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Desafios', href: '/challenges' },
        { title: challenge.title, href: `/challenges/${challenge.slug}` },
        { title: 'Ranking', href: `/challenges/${challenge.slug}/ranking` },
    ];

    const rankedRows = ranking.filter((row) => row.final_score !== null);
    const topScore = rankedRows.length > 0 ? rankedRows[0].final_score : null;
    const hasPassingScore = challenge.passing_score !== null;
    const approvedCount = hasPassingScore ? rankedRows.filter((row) => row.passed === true).length : 0;
    const divergenceCount = challenge.show_divergence ? rankedRows.filter((row) => row.has_divergence).length : 0;
    const hasCertificates = ranking.some((row) => Boolean(row.certificate_url));

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`Ranking — ${challenge.title}`} />

            <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-4 md:p-6">
                {/* Cabeçalho editorial */}
                <div className="nb-card overflow-hidden p-0">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-black bg-[#fbf8f2] px-5 py-2 dark:border-neutral-700 dark:bg-neutral-900">
                        <span className="font-mono text-[11px] font-black tracking-widest uppercase opacity-75">SCOREBENCH // CLASSIFICAÇÃO</span>
                        <span className="font-mono text-[11px] font-bold opacity-60">/{challenge.slug}/ranking</span>
                    </div>

                    <div className="flex flex-col gap-4 p-5">
                        <div className="flex flex-wrap items-start justify-between gap-4">
                            <div className="flex flex-col gap-2">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="nb-badge bg-amber-300 text-neutral-950">
                                        <Trophy className="size-3.5" />
                                        Ranking
                                    </span>
                                    <ChallengeStatusBadge status={challenge.status} label={challenge.status_label} />
                                    {hasPassingScore && (
                                        <span className="nb-badge bg-emerald-200 text-neutral-950">
                                            <Scale className="size-3" />
                                            Corte: {formatScore(challenge.passing_score)}
                                        </span>
                                    )}
                                    {challenge.is_blind && (
                                        <span className="nb-badge bg-violet-200 text-neutral-950">
                                            <EyeOff className="size-3" />
                                            Avaliação cega ativa
                                        </span>
                                    )}
                                </div>
                                <h1 className="text-2xl font-black tracking-tight sm:text-3xl">{challenge.title}</h1>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                                <a href={challenge.pdf_url} className="nb-btn nb-btn-primary text-xs">
                                    <FileDown className="size-4" />
                                    Exportar PDF
                                </a>

                                {challenge.csv_url && (
                                    <a href={challenge.csv_url} className="nb-btn nb-btn-info text-xs">
                                        <FileSpreadsheet className="size-4" />
                                        Exportar CSV
                                    </a>
                                )}

                                <Link href={`/challenges/${challenge.slug}`} className="nb-btn nb-btn-secondary shrink-0 text-xs">
                                    <ArrowLeft className="size-4" />
                                    Voltar ao desafio
                                </Link>
                            </div>
                        </div>

                        <div className="flex flex-col gap-2 border-t border-black/15 pt-3 dark:border-white/15">
                            <div className="flex flex-wrap items-center gap-3">
                                <span className="text-xs font-extrabold uppercase opacity-75">Fórmula aplicada:</span>
                                <FormulaPill formula={challenge.formula} />
                            </div>

                            {challenge.criteria.length > 0 && (
                                <p className="text-xs font-semibold opacity-75">
                                    Desempate determinístico: Nota final → {challenge.criteria.map((criterion) => criterion.name).join(' → ')} → Data
                                    de envio
                                </p>
                            )}
                        </div>
                    </div>
                </div>

                {/* Alerta de divergência para o administrador */}
                {challenge.show_divergence && divergenceCount > 0 && (
                    <div className="nb-card flex items-start gap-3 bg-orange-200 p-4 text-neutral-950">
                        <AlertTriangle className="mt-0.5 size-5 shrink-0" />
                        <div className="space-y-0.5 text-sm">
                            <p className="font-black uppercase">
                                Alerta de divergência na banca ({divergenceCount} {divergenceCount === 1 ? 'submissão' : 'submissões'})
                            </p>
                            <p className="text-xs font-semibold">
                                Há entregas com diferença igual ou superior a <strong>{formatScore(challenge.divergence_threshold)}</strong> pontos
                                entre a maior e a menor nota lançada pelos avaliadores - revise os pareceres individuais antes do encerramento
                                definitivo
                            </p>
                        </div>
                    </div>
                )}

                {/* Resumo */}
                <div className={`grid gap-4 sm:grid-cols-2 ${hasPassingScore ? 'lg:grid-cols-4' : 'lg:grid-cols-3'}`}>
                    <div className="nb-card overflow-hidden p-0">
                        <div className="border-b-2 border-black bg-amber-300 px-4 py-2 text-neutral-950">
                            <p className="text-[11px] font-black tracking-wider uppercase">Submissões</p>
                        </div>
                        <div className="flex items-baseline justify-between px-4 py-3">
                            <p className="font-mono text-3xl font-black">{ranking.length}</p>
                            <span className="text-xs font-semibold opacity-65">elegíveis</span>
                        </div>
                    </div>

                    <div className="nb-card overflow-hidden p-0">
                        <div className="border-b-2 border-black bg-lime-300 px-4 py-2 text-neutral-950">
                            <p className="text-[11px] font-black tracking-wider uppercase">Ranqueadas</p>
                        </div>
                        <div className="flex items-baseline justify-between px-4 py-3">
                            <p className="font-mono text-3xl font-black">{rankedRows.length}</p>
                            <span className="text-xs font-semibold opacity-65">com nota fechada</span>
                        </div>
                    </div>

                    <div className="nb-card overflow-hidden p-0">
                        <div className="border-b-2 border-black bg-sky-300 px-4 py-2 text-neutral-950">
                            <p className="text-[11px] font-black tracking-wider uppercase">Maior nota</p>
                        </div>
                        <div className="flex items-baseline justify-between px-4 py-3">
                            <p className="font-mono text-3xl font-black">{formatScore(topScore)}</p>
                            <span className="text-xs font-semibold opacity-65">líder atual</span>
                        </div>
                    </div>

                    {hasPassingScore && (
                        <div className="nb-card overflow-hidden p-0">
                            <div className="border-b-2 border-black bg-emerald-300 px-4 py-2 text-neutral-950">
                                <p className="text-[11px] font-black tracking-wider uppercase">Aprovadas</p>
                            </div>
                            <div className="flex items-baseline justify-between px-4 py-3">
                                <p className="font-mono text-3xl font-black">{approvedCount}</p>
                                <span className="text-xs font-semibold opacity-65">≥ {formatScore(challenge.passing_score)}</span>
                            </div>
                        </div>
                    )}
                </div>

                {ranking.length === 0 ? (
                    <div className="flex flex-col items-center justify-center gap-3 rounded-md border-2 border-dashed border-black/35 bg-[#fbf8f2] px-6 py-12 text-center dark:border-neutral-600 dark:bg-neutral-900/50">
                        <div className="flex size-12 items-center justify-center rounded-md border-2 border-black bg-amber-300 text-neutral-950 shadow-[2px_2px_0_0_#000]">
                            <Medal className="size-6" />
                        </div>
                        <div className="space-y-1">
                            <h2 className="text-lg font-black">Nenhuma submissão elegível registrada</h2>
                            <p className="max-w-md text-sm opacity-75">
                                O ranking será preenchido conforme as submissões homologadas receberem avaliações concluídas
                            </p>
                        </div>
                    </div>
                ) : (
                    <div className="nb-card overflow-hidden p-0">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-black bg-[#fbf8f2] px-5 py-2.5 dark:border-neutral-700 dark:bg-neutral-900">
                            <div className="flex items-center gap-2">
                                <Trophy className="size-4" />
                                <h2 className="text-sm font-black uppercase">Tabela de classificação</h2>
                            </div>
                            <span className="font-mono text-[11px] font-bold opacity-65">
                                {rankedRows.length} de {ranking.length} avaliada(s)
                            </span>
                        </div>

                        <div className="overflow-x-auto p-2 sm:p-4">
                            <table className="w-full min-w-170 border-collapse text-left text-sm">
                                <thead>
                                    <tr className="border-b-2 border-current text-xs font-black uppercase">
                                        <th className="px-3 py-3">Posição</th>
                                        <th className="px-3 py-3">Submissão</th>
                                        <th className="px-3 py-3">Candidato</th>
                                        {challenge.criteria.map((criterion) => (
                                            <th key={criterion.id} className="px-3 py-3 text-right">
                                                {criterion.name}
                                            </th>
                                        ))}
                                        <th className="px-3 py-3 text-right">Avaliações</th>
                                        <th className="px-3 py-3 text-right">Nota final</th>
                                        {hasPassingScore && <th className="px-3 py-3 text-center">Resultado</th>}
                                        {challenge.show_divergence && <th className="px-3 py-3 text-right">Divergência</th>}
                                        {hasCertificates && <th className="px-3 py-3 text-right">Certificado</th>}
                                    </tr>
                                </thead>
                                <tbody>
                                    {ranking.map((row) => {
                                        const isPodium = row.position !== null && row.position <= 3;

                                        return (
                                            <tr
                                                key={row.submission_id}
                                                className={`border-b border-current/15 last:border-b-0 ${
                                                    row.has_divergence
                                                        ? 'bg-orange-100/80 dark:bg-orange-950/30'
                                                        : row.position === 1
                                                          ? 'bg-amber-50/70 dark:bg-amber-950/20'
                                                          : ''
                                                }`}
                                            >
                                                <td className="px-3 py-3.5">
                                                    {row.position !== null ? (
                                                        <span className={`nb-badge ${positionBadgeClass(row.position)}`}>#{row.position}</span>
                                                    ) : (
                                                        <span className="nb-badge bg-zinc-200 text-neutral-950">Pendente</span>
                                                    )}
                                                </td>

                                                <td className="px-3 py-3.5">
                                                    <div className="flex flex-col gap-0.5">
                                                        <span className="font-bold">{row.submission_title ?? `Submissão #${row.submission_id}`}</span>
                                                        {row.repository_url && (
                                                            <a
                                                                href={row.repository_url}
                                                                target="_blank"
                                                                rel="noreferrer"
                                                                className="inline-flex items-center gap-1 text-xs underline opacity-75 hover:opacity-100"
                                                            >
                                                                <ExternalLink className="size-3" />
                                                                Repositório
                                                            </a>
                                                        )}
                                                    </div>
                                                </td>

                                                <td className="px-3 py-3.5 font-medium">{row.candidate_name ?? '—'}</td>

                                                {challenge.criteria.map((criterion) => (
                                                    <td key={criterion.id} className="px-3 py-3.5 text-right font-mono text-xs font-bold">
                                                        {row.final_score !== null ? formatScore(row.criterion_averages[criterion.key] ?? 0) : '—'}
                                                    </td>
                                                ))}

                                                <td className="px-3 py-3.5 text-right font-mono text-xs font-bold">
                                                    {row.completed_evaluations_count}
                                                </td>

                                                <td className="px-3 py-3.5 text-right">
                                                    <span className="nb-code font-black">{formatScore(row.final_score)}</span>
                                                </td>

                                                {hasPassingScore && (
                                                    <td className="px-3 py-3.5 text-center">
                                                        {row.passed === true ? (
                                                            <span className="nb-badge bg-emerald-300 text-neutral-950">
                                                                <CheckCircle2 className="size-3" />
                                                                Aprovado
                                                            </span>
                                                        ) : row.passed === false ? (
                                                            <span className="nb-badge bg-rose-300 text-neutral-950">
                                                                <XCircle className="size-3" />
                                                                Não classificado
                                                            </span>
                                                        ) : (
                                                            <span className="text-xs opacity-45">—</span>
                                                        )}
                                                    </td>
                                                )}

                                                {challenge.show_divergence && (
                                                    <td className="px-3 py-3.5 text-right">
                                                        {row.has_divergence ? (
                                                            <span
                                                                className="nb-badge bg-orange-300 text-neutral-950"
                                                                title={`Amplitude de ${formatScore(row.score_spread ?? 0)} pontos entre avaliadores`}
                                                            >
                                                                <AlertTriangle className="size-3" />Δ {formatScore(row.score_spread ?? 0)}
                                                            </span>
                                                        ) : (
                                                            <span className="font-mono text-xs opacity-50">
                                                                {row.completed_evaluations_count >= 2
                                                                    ? `Δ ${formatScore(row.score_spread ?? 0)}`
                                                                    : '—'}
                                                            </span>
                                                        )}
                                                    </td>
                                                )}

                                                {hasCertificates && (
                                                    <td className="px-3 py-3.5 text-right">
                                                        {row.certificate_url ? (
                                                            <a
                                                                href={row.certificate_url}
                                                                className={`nb-btn px-2.5 py-1.5 text-xs ${
                                                                    isPodium ? 'nb-btn-primary' : 'nb-btn-secondary'
                                                                }`}
                                                            >
                                                                <Award className="size-3.5" />
                                                                {isPodium ? 'Premiação' : 'Participação'}
                                                            </a>
                                                        ) : (
                                                            <span className="text-xs opacity-45">—</span>
                                                        )}
                                                    </td>
                                                )}
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
