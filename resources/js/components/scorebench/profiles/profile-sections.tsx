import { type AdminProfileData, type CandidateProfileData, type ChallengeSummary, type EvaluatorProfileData } from '@/types/profile';
import { Link } from '@inertiajs/react';
import { ArrowUpRight, Calendar, CheckCircle2, Clock, EyeOff, FileCode2, Trophy } from 'lucide-react';

const CHALLENGE_STATUS_STYLES: Record<string, string> = {
    draft: 'bg-sky-200 text-neutral-950',
    open: 'bg-emerald-200 text-neutral-950',
    evaluating: 'bg-amber-200 text-neutral-950',
    closed: 'bg-neutral-200 text-neutral-950',
};

const HOMOLOGATION_STATUS_STYLES: Record<string, string> = {
    approved: 'bg-emerald-200 text-neutral-950',
    rejected: 'bg-rose-200 text-neutral-950',
    pending: 'bg-amber-200 text-neutral-950',
};

function formatShortDate(iso: string | null): string | null {
    if (!iso) {
        return null;
    }

    const parsed = new Date(iso);

    if (Number.isNaN(parsed.getTime())) {
        return null;
    }

    return new Intl.DateTimeFormat('pt-BR', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
    }).format(parsed);
}

function StatCard({ label, value, tone = 'bg-white dark:bg-neutral-900' }: { label: string; value: number; tone?: string }) {
    return (
        <div className={`nb-card-muted flex flex-col gap-1 p-4 ${tone}`}>
            <span className="text-[11px] font-extrabold uppercase opacity-75">{label}</span>
            <span className="font-mono text-2xl leading-none font-black">{value}</span>
        </div>
    );
}

function ChallengeRow({ challenge, extraLabel }: { challenge: ChallengeSummary; extraLabel?: string | null }) {
    const statusClass = CHALLENGE_STATUS_STYLES[challenge.status] ?? 'bg-neutral-200 text-neutral-950';
    const deadlineLabel = formatShortDate(challenge.closed_at ?? challenge.submission_deadline);

    return (
        <Link
            href={`/challenges/${challenge.slug}`}
            className="nb-card-muted group flex flex-col justify-between gap-3 p-4 transition-transform hover:-translate-x-0.5 hover:-translate-y-0.5 sm:flex-row sm:items-center"
        >
            <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                    <span className={`inline-flex rounded-sm border-2 border-black px-2 py-0.5 text-[10px] font-black uppercase ${statusClass}`}>
                        {challenge.status_label}
                    </span>
                    {challenge.track && (
                        <span className="font-mono text-[11px] font-bold uppercase opacity-70">{challenge.track}</span>
                    )}
                </div>

                <p className="truncate text-sm font-black">{challenge.title}</p>

                <div className="flex flex-wrap items-center gap-3 text-[11px] opacity-70">
                    {extraLabel && <span>{extraLabel}</span>}
                    {deadlineLabel && (
                        <span className="inline-flex items-center gap-1">
                            <Calendar className="size-3" />
                            {challenge.status === 'closed' ? `Encerrado em ${deadlineLabel}` : `Prazo: ${deadlineLabel}`}
                        </span>
                    )}
                </div>
            </div>

            <ArrowUpRight className="size-4 shrink-0 opacity-60 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100" />
        </Link>
    );
}

export function AdminProfileSection({ data }: { data: AdminProfileData }) {
    return (
        <section className="space-y-5">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <StatCard label="Desafios criados" value={data.stats.created_challenges_count} />
                <StatCard label="Abertos" value={data.stats.open_challenges_count} tone="bg-emerald-100 text-neutral-950" />
                <StatCard label="Em avaliação" value={data.stats.evaluating_challenges_count} tone="bg-amber-100 text-neutral-950" />
                <StatCard label="Encerrados" value={data.stats.closed_challenges_count} />
            </div>

            <div className="nb-card space-y-4 p-5">
                <div className="flex items-center gap-2">
                    <Trophy className="size-4" />
                    <h2 className="text-sm font-black uppercase">Desafios organizados</h2>
                </div>

                {data.created_challenges.length === 0 ? (
                    <p className="text-xs opacity-70">Nenhum desafio publicado ainda</p>
                ) : (
                    <div className="flex flex-col gap-3">
                        {data.created_challenges.map((challenge) => (
                            <ChallengeRow key={challenge.id} challenge={challenge} />
                        ))}
                    </div>
                )}
            </div>
        </section>
    );
}

export function EvaluatorProfileSection({ data }: { data: EvaluatorProfileData }) {
    const showPending = data.stats.pending_evaluations_count !== null;

    return (
        <section className="space-y-5">
            <div className={`grid gap-3 ${showPending ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-2'}`}>
                <StatCard label="Bancas integradas" value={data.stats.assigned_challenges_count} />
                <StatCard
                    label="Avaliações concluídas"
                    value={data.stats.completed_evaluations_count}
                    tone="bg-emerald-100 text-neutral-950"
                />
                {showPending && data.stats.pending_evaluations_count !== null && (
                    <StatCard
                        label="Avaliações pendentes"
                        value={data.stats.pending_evaluations_count}
                        tone="bg-amber-100 text-neutral-950"
                    />
                )}
            </div>

            <div className="nb-card space-y-4 p-5">
                <div className="flex items-center gap-2">
                    <CheckCircle2 className="size-4" />
                    <h2 className="text-sm font-black uppercase">Bancas e desafios avaliados</h2>
                </div>

                {data.assigned_challenges.length === 0 ? (
                    <p className="text-xs opacity-70">Nenhuma participação em banca registrada ainda</p>
                ) : (
                    <div className="flex flex-col gap-3">
                        {data.assigned_challenges.map((challenge) => (
                            <ChallengeRow key={challenge.id} challenge={challenge} />
                        ))}
                    </div>
                )}
            </div>
        </section>
    );
}

export function CandidateProfileSection({
    data,
    hiddenBlindSubmissionsCount,
}: {
    data: CandidateProfileData;
    hiddenBlindSubmissionsCount: number;
}) {
    return (
        <section className="space-y-5">
            {hiddenBlindSubmissionsCount > 0 && (
                <div className="nb-card-muted flex items-start gap-3 bg-amber-100 p-4 text-xs font-bold text-neutral-950">
                    <EyeOff className="mt-0.5 size-4 shrink-0" />
                    <p>
                        {hiddenBlindSubmissionsCount} submissão(ões) em desafio(s) com <strong>avaliação cega</strong> em andamento está(ão)
                        oculta(s) nesta visualização para preservar a imparcialidade da banca
                    </p>
                </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <StatCard label="Inscrições" value={data.stats.enrolled_challenges_count} />
                <StatCard label="Submissões enviadas" value={data.stats.submissions_count} />
                <StatCard
                    label="Entregas homologadas"
                    value={data.stats.approved_submissions_count}
                    tone="bg-emerald-100 text-neutral-950"
                />
            </div>

            <div className="nb-card space-y-4 p-5">
                <div className="flex items-center gap-2">
                    <FileCode2 className="size-4" />
                    <h2 className="text-sm font-black uppercase">Submissões recentes</h2>
                </div>

                {data.submissions.length === 0 ? (
                    <p className="text-xs opacity-70">Nenhuma submissão visível até o momento</p>
                ) : (
                    <div className="flex flex-col gap-3">
                        {data.submissions.map((submission) => {
                            const statusClass =
                                HOMOLOGATION_STATUS_STYLES[submission.homologation_status] ?? 'bg-neutral-200 text-neutral-950';
                            const submittedLabel = formatShortDate(submission.submitted_at);

                            return (
                                <Link
                                    key={submission.id}
                                    href={`/challenges/${submission.challenge_slug}`}
                                    className="nb-card-muted group flex flex-col justify-between gap-3 p-4 transition-transform hover:-translate-x-0.5 hover:-translate-y-0.5 sm:flex-row sm:items-center"
                                >
                                    <div className="min-w-0 space-y-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span
                                                className={`inline-flex rounded-sm border-2 border-black px-2 py-0.5 text-[10px] font-black uppercase ${statusClass}`}
                                            >
                                                {submission.homologation_status_label}
                                            </span>
                                            <span className="truncate text-[11px] font-bold opacity-70">{submission.challenge_title}</span>
                                        </div>

                                        <p className="truncate text-sm font-black">{submission.title}</p>

                                        <div className="flex flex-wrap items-center gap-3 text-[11px] opacity-70">
                                            {submission.tech_stack && <span className="font-mono">{submission.tech_stack}</span>}
                                            {submittedLabel && (
                                                <span className="inline-flex items-center gap-1">
                                                    <Clock className="size-3" />
                                                    Enviado em {submittedLabel}
                                                </span>
                                            )}
                                        </div>
                                    </div>

                                    <ArrowUpRight className="size-4 shrink-0 opacity-60 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100" />
                                </Link>
                            );
                        })}
                    </div>
                )}
            </div>

            <div className="nb-card space-y-4 p-5">
                <div className="flex items-center gap-2">
                    <Trophy className="size-4" />
                    <h2 className="text-sm font-black uppercase">Desafios inscritos</h2>
                </div>

                {data.enrolled_challenges.length === 0 ? (
                    <p className="text-xs opacity-70">Nenhuma inscrição visível até o momento</p>
                ) : (
                    <div className="flex flex-col gap-3">
                        {data.enrolled_challenges.map((challenge) => {
                            const enrolledDate = formatShortDate(challenge.enrolled_at);

                            return (
                                <ChallengeRow
                                    key={challenge.id}
                                    challenge={challenge}
                                    extraLabel={enrolledDate ? `Inscrito em ${enrolledDate}` : null}
                                />
                            );
                        })}
                    </div>
                )}
            </div>
        </section>
    );
}