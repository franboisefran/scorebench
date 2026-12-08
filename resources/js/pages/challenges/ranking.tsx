import { FormulaPill } from '@/components/scorebench/formula-pill';
import { ChallengeStatusBadge } from '@/components/scorebench/status-badge';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { type ChallengeStatus, type RankingRow } from '@/types/scorebench';
import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, ExternalLink, Medal, Trophy } from 'lucide-react';

interface RankingChallengeSummary {
    id: number;
    title: string;
    slug: string;
    formula: string;
    status: ChallengeStatus;
    status_label: string;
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
        return 'bg-yellow-300';
    }
    if (position === 2) {
        return 'bg-zinc-200';
    }
    if (position === 3) {
        return 'bg-orange-300';
    }

    return 'bg-white';
}

export default function ChallengesRanking({ challenge, ranking }: ChallengeRankingProps) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Desafios', href: '/challenges' },
        { title: challenge.title, href: `/challenges/${challenge.slug}` },
        { title: 'Ranking', href: `/challenges/${challenge.slug}/ranking` },
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`Ranking — ${challenge.title}`} />

            <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-4 md:p-6">
                <div className="nb-card flex flex-col gap-4 p-5">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                        <div className="flex flex-col gap-2">
                            <div className="flex items-center gap-2">
                                <span className="nb-badge bg-yellow-300">
                                    <Trophy className="size-3.5" />
                                    Ranking
                                </span>
                                <ChallengeStatusBadge status={challenge.status} label={challenge.status_label} />
                            </div>
                            <h1 className="text-2xl font-black tracking-tight sm:text-3xl">{challenge.title}</h1>
                        </div>

                        <Link href={`/challenges/${challenge.slug}`} className="nb-btn nb-btn-secondary">
                            <ArrowLeft className="size-4" />
                            Voltar ao desafio
                        </Link>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                        <span className="text-xs font-extrabold uppercase opacity-75">Fórmula aplicada:</span>
                        <FormulaPill formula={challenge.formula} />
                    </div>

                    {challenge.criteria.length > 0 && (
                        <p className="text-xs font-semibold opacity-75">
                            Desempate determinístico: Nota final →{' '}
                            {challenge.criteria.map((criterion) => criterion.name).join(' → ')} → Data de envio
                        </p>
                    )}
                </div>

                {ranking.length === 0 ? (
                    <div className="nb-card-muted flex flex-col items-center justify-center gap-2 p-10 text-center">
                        <Medal className="size-8" />
                        <h2 className="text-lg font-black">Nenhuma submissão registrada</h2>
                        <p className="text-sm opacity-75">
                            O ranking será preenchido conforme as submissões receberem avaliações concluídas
                        </p>
                    </div>
                ) : (
                    <div className="nb-card overflow-x-auto p-2 sm:p-4">
                        <table className="w-full min-w-[680px] border-collapse text-left text-sm">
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
                                </tr>
                            </thead>
                            <tbody>
                                {ranking.map((row) => (
                                    <tr
                                        key={row.submission_id}
                                        className="border-b border-current/20 last:border-b-0"
                                    >
                                        <td className="px-3 py-3.5">
                                            {row.position !== null ? (
                                                <span className={`nb-badge ${positionBadgeClass(row.position)}`}>
                                                    #{row.position}
                                                </span>
                                            ) : (
                                                <span className="nb-badge bg-zinc-200">Pendente</span>
                                            )}
                                        </td>

                                        <td className="px-3 py-3.5">
                                            <div className="flex flex-col gap-0.5">
                                                <span className="font-bold">
                                                    {row.submission_title ?? `Submissão #${row.submission_id}`}
                                                </span>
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
                                            <td
                                                key={criterion.id}
                                                className="px-3 py-3.5 text-right font-mono text-xs font-bold"
                                            >
                                                {row.final_score !== null
                                                    ? formatScore(row.criterion_averages[criterion.key] ?? 0)
                                                    : '—'}
                                            </td>
                                        ))}

                                        <td className="px-3 py-3.5 text-right font-mono text-xs font-bold">
                                            {row.completed_evaluations_count}
                                        </td>

                                        <td className="px-3 py-3.5 text-right">
                                            <span className="nb-code font-black">{formatScore(row.final_score)}</span>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </AppLayout>
    );
}