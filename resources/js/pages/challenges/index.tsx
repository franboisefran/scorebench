import { PendingInvitationsPanel } from '@/components/scorebench/pending-invitations-panel';
import { AppealStatusBadge, ChallengeStatusBadge, HomologationStatusBadge } from '@/components/scorebench/status-badge';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { type ChallengeListItem, type ChallengeStatus, type EvaluatorPendingInvitation } from '@/types/scorebench';
import { Head, Link } from '@inertiajs/react';
import { ArrowRight, CalendarClock, FileText, ListChecks, Lock, Paperclip, Plus, Trophy, Users } from 'lucide-react';
import { useState } from 'react';

interface ChallengesIndexProps {
    challenges: ChallengeListItem[];
    pendingInvitations?: EvaluatorPendingInvitation[];
    canCreate: boolean;
}

const breadcrumbs: BreadcrumbItem[] = [
    {
        title: 'Desafios',
        href: '/challenges',
    },
];

const STATUS_FILTER_OPTIONS: Array<{ value: 'all' | ChallengeStatus; label: string }> = [
    { value: 'all', label: 'Todos' },
    { value: 'open', label: 'Abertos' },
    { value: 'evaluating', label: 'Em avaliação' },
    { value: 'draft', label: 'Rascunhos' },
    { value: 'closed', label: 'Encerrados' },
];

function pluralize(count: number, singular: string, plural: string): string {
    return `${count} ${count === 1 ? singular : plural}`;
}

function formatDeadline(iso: string): string {
    return new Intl.DateTimeFormat('pt-BR', {
        dateStyle: 'short',
        timeStyle: 'short',
    }).format(new Date(iso));
}

function formatShortDate(iso: string): string {
    return new Intl.DateTimeFormat('pt-BR', {
        dateStyle: 'short',
    }).format(new Date(iso));
}

export default function ChallengesIndex({ challenges, pendingInvitations = [], canCreate }: ChallengesIndexProps) {
    const [statusFilter, setStatusFilter] = useState<'all' | ChallengeStatus>('all');

    const availableFilters = STATUS_FILTER_OPTIONS.filter(
        (option) => option.value === 'all' || challenges.some((challenge) => challenge.status === option.value),
    );

    const filteredChallenges = statusFilter === 'all' ? challenges : challenges.filter((challenge) => challenge.status === statusFilter);

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Desafios" />

            <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-4 md:p-6">
                {/* Cabeçalho editorial */}
                <div className="nb-card overflow-hidden p-0">
                    <div className="nb-topbar">
                        <span className="font-mono text-[11px] font-black tracking-widest uppercase opacity-75">SCOREBENCH // DESAFIOS</span>
                        <span className="font-mono text-[11px] font-bold opacity-60">{pluralize(challenges.length, 'desafio', 'desafios')}</span>
                    </div>

                    <div className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                        <div>
                            <h1 className="text-2xl font-black tracking-tight sm:text-3xl">Desafios</h1>
                            <p className="mt-1 text-sm opacity-80">Acompanhe desafios ativos, critérios de pontuação e resultados por etapa</p>
                        </div>

                        {canCreate && (
                            <Link href="/challenges/create" className="nb-btn nb-btn-primary shrink-0 whitespace-nowrap">
                                <Plus className="size-4" />
                                Novo desafio
                            </Link>
                        )}
                    </div>
                </div>

                {/* Convites pendentes para o avaliador */}
                <PendingInvitationsPanel invitations={pendingInvitations} />

                {/* Filtros por status */}
                {challenges.length > 0 && availableFilters.length > 2 && (
                    <div className="flex flex-wrap items-center gap-2">
                        {availableFilters.map((tab) => (
                            <button
                                key={tab.value}
                                type="button"
                                onClick={() => setStatusFilter(tab.value)}
                                className={`nb-tab ${statusFilter === tab.value ? 'nb-tab-active' : ''}`}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>
                )}

                {challenges.length === 0 ? (
                    <div className="flex flex-col items-center justify-center gap-3 rounded-md border-2 border-dashed border-black/35 bg-[#faf7f0] px-6 py-12 text-center dark:border-neutral-600 dark:bg-neutral-900/50">
                        <div className="flex size-12 items-center justify-center rounded-md border-2 border-black bg-[#faf7f0] text-neutral-950 shadow-[2px_2px_0_0_#000]">
                            <Trophy className="size-6" />
                        </div>
                        <div className="space-y-1">
                            <h2 className="text-lg font-black">Nenhum desafio disponível</h2>
                            <p className="max-w-md text-sm opacity-75">
                                {canCreate
                                    ? 'Crie o primeiro desafio definindo os critérios, a fórmula de cálculo e os convites da banca.'
                                    : 'Ainda não há desafios confirmados para o seu perfil neste momento.'}
                            </p>
                        </div>
                        {canCreate && (
                            <Link href="/challenges/create" className="nb-btn nb-btn-primary mt-2">
                                <Plus className="size-4" />
                                Criar desafio
                            </Link>
                        )}
                    </div>
                ) : filteredChallenges.length === 0 ? (
                    <div className="flex flex-col items-center justify-center gap-2 rounded-md border-2 border-dashed border-black/35 bg-[#faf7f0] px-6 py-10 text-center dark:border-neutral-600 dark:bg-neutral-900/50">
                        <p className="text-sm font-extrabold">Nenhum desafio neste status</p>
                        <button type="button" onClick={() => setStatusFilter('all')} className="text-xs font-extrabold uppercase underline">
                            Ver todos os desafios
                        </button>
                    </div>
                ) : (
                    <div className="grid gap-5 md:grid-cols-2">
                        {filteredChallenges.map((challenge) => (
                            <Link
                                key={challenge.id}
                                href={`/challenges/${challenge.slug}`}
                                className="nb-card-interactive flex flex-col justify-between overflow-hidden p-0"
                            >
                                <div className="nb-topbar flex-nowrap gap-3">
                                    <span className="min-w-0 flex-1 truncate font-mono text-[11px] font-black tracking-wider uppercase opacity-70">
                                        /{challenge.slug}
                                    </span>
                                    <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
                                        {challenge.my_homologation_status && (
                                            <HomologationStatusBadge
                                                status={challenge.my_homologation_status}
                                                label={challenge.my_homologation_status_label ?? challenge.my_homologation_status}
                                            />
                                        )}
                                        {challenge.my_appeal_status && challenge.my_appeal_status !== 'none' && (
                                            <AppealStatusBadge
                                                status={challenge.my_appeal_status}
                                                label={challenge.my_appeal_status_label ?? challenge.my_appeal_status}
                                            />
                                        )}
                                        <ChallengeStatusBadge status={challenge.status} label={challenge.status_label} />
                                    </div>
                                </div>

                                <div className="flex flex-1 flex-col justify-between gap-4 p-5">
                                    <div className="flex flex-col gap-2.5">
                                        {(challenge.track ||
                                            challenge.difficulty_label ||
                                            challenge.has_briefing ||
                                            (challenge.status === 'closed' && challenge.closed_at)) && (
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <div className="flex flex-wrap items-center gap-1.5">
                                                    {challenge.track && (
                                                        <span className="rounded-sm border border-black/50 bg-[#faf7f0] px-1.5 py-0.5 text-[10px] font-black text-neutral-950 uppercase dark:border-neutral-600 dark:bg-neutral-800 dark:text-neutral-100">
                                                            {challenge.track}
                                                        </span>
                                                    )}
                                                    {challenge.difficulty_label && (
                                                        <span className="rounded-sm border border-black/50 bg-[#faf7f0] px-1.5 py-0.5 text-[10px] font-black text-neutral-950 uppercase dark:border-neutral-600 dark:bg-neutral-800 dark:text-neutral-100">
                                                            {challenge.difficulty_label}
                                                        </span>
                                                    )}
                                                    {challenge.has_briefing && (
                                                        <span className="inline-flex items-center gap-1 rounded-sm border border-black/50 bg-[#faf7f0] px-1.5 py-0.5 text-[10px] font-black text-neutral-950 uppercase dark:border-neutral-600 dark:bg-neutral-800 dark:text-neutral-100">
                                                            <Paperclip className="size-2.5" />
                                                            Edital
                                                        </span>
                                                    )}
                                                </div>

                                                {challenge.status === 'closed' && challenge.closed_at && (
                                                    <span className="ml-auto inline-flex items-center gap-1 font-mono text-[11px] font-bold opacity-65">
                                                        <Lock className="size-3" />
                                                        Encerrado em {formatShortDate(challenge.closed_at)}
                                                    </span>
                                                )}
                                            </div>
                                        )}

                                        <h2 className="text-lg leading-snug font-black">{challenge.title}</h2>

                                        {challenge.description && <p className="line-clamp-2 text-sm opacity-80">{challenge.description}</p>}

                                        {challenge.allowed_languages.length > 0 && (
                                            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                                                {challenge.allowed_languages.slice(0, 4).map((lang) => (
                                                    <span
                                                        key={lang}
                                                        className="rounded-sm border border-black/30 bg-[#faf7f0] px-1.5 py-0.5 font-mono text-[11px] font-bold text-neutral-950 dark:border-neutral-600 dark:bg-neutral-800 dark:text-neutral-100"
                                                    >
                                                        {lang}
                                                    </span>
                                                ))}
                                                {challenge.allowed_languages.length > 4 && (
                                                    <span className="font-mono text-[11px] font-bold opacity-65">
                                                        +{challenge.allowed_languages.length - 4}
                                                    </span>
                                                )}
                                            </div>
                                        )}

                                        {challenge.submission_deadline && (
                                            <p className="inline-flex items-center gap-1.5 text-xs font-bold opacity-75">
                                                <CalendarClock className="size-3.5" />
                                                Prazo: {formatDeadline(challenge.submission_deadline)}
                                            </p>
                                        )}
                                    </div>

                                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-black/15 pt-3.5 text-xs font-bold dark:border-white/15">
                                        <div className="flex flex-wrap items-center gap-3.5">
                                            <span className="inline-flex items-center gap-1.5">
                                                <ListChecks className="size-3.5 opacity-75" />
                                                {pluralize(challenge.criteria_count, 'critério', 'critérios')}
                                            </span>
                                            <span className="inline-flex items-center gap-1.5">
                                                <FileText className="size-3.5 opacity-75" />
                                                {pluralize(challenge.submissions_count, 'submissão', 'submissões')}
                                            </span>
                                            <span className="inline-flex items-center gap-1.5">
                                                <Users className="size-3.5 opacity-75" />
                                                {pluralize(challenge.evaluators_count, 'avaliador', 'avaliadores')}
                                            </span>
                                        </div>

                                        <span className="inline-flex items-center gap-1 font-extrabold uppercase">
                                            Abrir
                                            <ArrowRight className="size-3.5" />
                                        </span>
                                    </div>
                                </div>
                            </Link>
                        ))}
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
