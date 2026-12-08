import { ChallengeStatusBadge } from '@/components/scorebench/status-badge';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { type ChallengeListItem } from '@/types/scorebench';
import { Head, Link } from '@inertiajs/react';
import { ArrowRight, FileText, ListChecks, Plus, Trophy, Users } from 'lucide-react';

interface ChallengesIndexProps {
    challenges: ChallengeListItem[];
    canCreate: boolean;
}

const breadcrumbs: BreadcrumbItem[] = [
    {
        title: 'Desafios',
        href: '/challenges',
    },
];

export default function ChallengesIndex({ challenges, canCreate }: ChallengesIndexProps) {
    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Desafios" />

            <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-4 md:p-6">
                <div className="nb-card flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                    <div>
                        <p className="text-xs font-extrabold tracking-widest uppercase opacity-70">ScoreBench</p>
                        <h1 className="mt-1 text-2xl font-black tracking-tight sm:text-3xl">Desafios</h1>
                        <p className="mt-1 text-sm opacity-80">
                            Acompanhe desafios ativos, critérios de pontuação e resultados por etapa.
                        </p>
                    </div>

                    {canCreate && (
                        <Link href="/challenges/create" className="nb-btn nb-btn-primary shrink-0">
                            <Plus className="size-4" />
                            Novo desafio
                        </Link>
                    )}
                </div>

                {challenges.length === 0 ? (
                    <div className="nb-card-muted flex flex-col items-center justify-center gap-3 p-10 text-center">
                        <div className="nb-badge bg-yellow-300 p-3">
                            <Trophy className="size-6" />
                        </div>
                        <h2 className="text-lg font-black">Nenhum desafio disponível</h2>
                        <p className="max-w-md text-sm opacity-75">
                            {canCreate
                                ? 'Crie o primeiro desafio definindo os critérios, a fórmula de cálculo e a banca de avaliadores.'
                                : 'Ainda não há desafios visíveis para o seu perfil neste momento.'}
                        </p>
                        {canCreate && (
                            <Link href="/challenges/create" className="nb-btn nb-btn-primary mt-2">
                                <Plus className="size-4" />
                                Criar desafio
                            </Link>
                        )}
                    </div>
                ) : (
                    <div className="grid gap-5 md:grid-cols-2">
                        {challenges.map((challenge) => (
                            <Link
                                key={challenge.id}
                                href={`/challenges/${challenge.slug}`}
                                className="nb-card-interactive flex flex-col justify-between gap-4 p-5"
                            >
                                <div className="flex flex-col gap-3">
                                    <div className="flex items-start justify-between gap-3">
                                        <h2 className="text-lg leading-snug font-black">{challenge.title}</h2>
                                        <ChallengeStatusBadge status={challenge.status} label={challenge.status_label} />
                                    </div>

                                    {challenge.description && (
                                        <p className="line-clamp-2 text-sm opacity-80">{challenge.description}</p>
                                    )}
                                </div>

                                <div className="flex flex-wrap items-center justify-between gap-3 border-t-2 border-dashed border-current/20 pt-4 text-xs font-bold">
                                    <div className="flex flex-wrap items-center gap-3">
                                        <span className="inline-flex items-center gap-1.5">
                                            <ListChecks className="size-3.5" />
                                            {challenge.criteria_count} critério(s)
                                        </span>
                                        <span className="inline-flex items-center gap-1.5">
                                            <FileText className="size-3.5" />
                                            {challenge.submissions_count} submissão(ões)
                                        </span>
                                        <span className="inline-flex items-center gap-1.5">
                                            <Users className="size-3.5" />
                                            {challenge.evaluators_count} avaliador(es)
                                        </span>
                                    </div>

                                    <span className="inline-flex items-center gap-1 font-extrabold uppercase">
                                        Abrir
                                        <ArrowRight className="size-3.5" />
                                    </span>
                                </div>
                            </Link>
                        ))}
                    </div>
                )}
            </div>
        </AppLayout>
    );
}