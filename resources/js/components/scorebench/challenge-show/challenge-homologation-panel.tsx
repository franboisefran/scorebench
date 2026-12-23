import { formatDateTime } from '@/lib/scorebench';
import { type AdminSubmissionItem, type ChallengeStatus, type HomologationCounts, type HomologationStatus } from '@/types/scorebench';
import { Link, router, usePage } from '@inertiajs/react';
import { Check, CheckCheck, ExternalLink, FileDown, ShieldCheck, X } from 'lucide-react';
import { useState } from 'react';

interface ChallengeHomologationPanelProps {
    challengeSlug: string;
    challengeStatus: ChallengeStatus;
    submissions: AdminSubmissionItem[];
    counts: HomologationCounts;
}

const STATUS_BADGE: Record<HomologationStatus, string> = {
    pending: 'bg-amber-300',
    approved: 'bg-emerald-300',
    rejected: 'bg-rose-300',
};

export function ChallengeHomologationPanel({ challengeSlug, challengeStatus, submissions, counts }: ChallengeHomologationPanelProps) {
    const pageErrors = usePage<{ errors: Record<string, string> }>().props.errors ?? {};
    const [filter, setFilter] = useState<'all' | HomologationStatus>('all');
    const [processingId, setProcessingId] = useState<number | null>(null);
    const [approvingAll, setApprovingAll] = useState(false);
    const [rejectingId, setRejectingId] = useState<number | null>(null);
    const [rejectNotes, setRejectNotes] = useState('');

    const canHomologate = challengeStatus === 'open' || challengeStatus === 'evaluating';
    const filtered = filter === 'all' ? submissions : submissions.filter((item) => item.homologation_status === filter);

    function handleUpdateStatus(submissionId: number, status: HomologationStatus, notes?: string): void {
        router.patch(
            `/challenges/${challengeSlug}/submissions/${submissionId}/homologation`,
            { status, notes: notes ?? null },
            {
                preserveScroll: true,
                onStart: () => setProcessingId(submissionId),
                onSuccess: () => {
                    setRejectingId(null);
                    setRejectNotes('');
                },
                onFinish: () => setProcessingId(null),
            },
        );
    }

    function handleApproveAll(): void {
        router.post(
            `/challenges/${challengeSlug}/homologation/approve-all`,
            {},
            {
                preserveScroll: true,
                onStart: () => setApprovingAll(true),
                onFinish: () => setApprovingAll(false),
            },
        );
    }

    return (
        <section className="nb-card flex flex-col gap-4 p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                    <div className="flex items-center gap-2">
                        <ShieldCheck className="size-4" />
                        <h2 className="text-base font-black uppercase">Homologação de submissões</h2>
                    </div>
                    <p className="text-xs opacity-75">
                        Apenas submissões homologadas entram na distribuição para a banca avaliadora — todas as pendentes precisam ser decididas antes
                        da alocação
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    {canHomologate && counts.pending > 0 && (
                        <button type="button" disabled={approvingAll} onClick={handleApproveAll} className="nb-btn nb-btn-primary text-xs">
                            <CheckCheck className="size-3.5" />
                            {approvingAll ? 'Homologando...' : `Homologar pendentes (${counts.pending})`}
                        </button>
                    )}

                    <a href={`/challenges/${challengeSlug}/homologation/pdf`} className="nb-btn nb-btn-secondary text-xs">
                        <FileDown className="size-3.5" />
                        Relatório PDF
                    </a>
                </div>
            </div>

            {pageErrors.homologation && (
                <div className="nb-card-muted bg-rose-200 p-3 text-sm font-bold text-neutral-950">{pageErrors.homologation}</div>
            )}

            <div className="flex flex-wrap items-center gap-2">
                {(
                    [
                        { key: 'all', label: `Todas (${counts.total})` },
                        { key: 'pending', label: `Pendentes (${counts.pending})` },
                        { key: 'approved', label: `Homologadas (${counts.approved})` },
                        { key: 'rejected', label: `Indeferidas (${counts.rejected})` },
                    ] as const
                ).map((tab) => (
                    <button
                        key={tab.key}
                        type="button"
                        onClick={() => setFilter(tab.key)}
                        className={`cursor-pointer rounded-md border-2 px-3 py-1 text-xs font-extrabold transition-all ${
                            filter === tab.key
                                ? 'border-black bg-amber-300 text-neutral-950 shadow-[2px_2px_0_0_#000]'
                                : 'border-black/25 bg-[#fbf8f2] hover:border-black dark:border-neutral-700 dark:bg-neutral-900'
                        }`}
                    >
                        {tab.label}
                    </button>
                ))}
            </div>

            {submissions.length === 0 ? (
                <p className="text-xs opacity-70">Nenhuma submissão enviada pelos candidatos ainda</p>
            ) : filtered.length === 0 ? (
                <p className="text-xs opacity-70">Nenhuma submissão neste filtro</p>
            ) : (
                <div className="flex flex-col gap-2.5">
                    {filtered.map((submission) => {
                        const isBusy = processingId === submission.id;
                        const isRejecting = rejectingId === submission.id;
                        const lockedByEvaluation = submission.has_completed_evaluations;

                        return (
                            <div key={submission.id} className="nb-card-muted flex flex-col gap-3 p-4">
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div className="min-w-0 space-y-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className={`nb-badge ${STATUS_BADGE[submission.homologation_status]}`}>
                                                {submission.homologation_status_label}
                                            </span>
                                            <Link href={`/submissions/${submission.id}`} className="text-sm font-black underline">
                                                {submission.title}
                                            </Link>
                                            {submission.repository_url && (
                                                <a
                                                    href={submission.repository_url}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="inline-flex items-center gap-1 text-xs font-bold underline opacity-75"
                                                >
                                                    <ExternalLink className="size-3" />
                                                    Repo
                                                </a>
                                            )}
                                        </div>

                                        <p className="text-xs font-semibold opacity-80">
                                            {submission.candidate_name} ({submission.candidate_email}) • Enviada em{' '}
                                            {formatDateTime(submission.submitted_at)}
                                        </p>

                                        {submission.homologation_notes && (
                                            <p className="rounded-xs border border-black/20 bg-rose-100 px-2.5 py-1 text-xs font-semibold text-neutral-950">
                                                Motivo: {submission.homologation_notes}
                                            </p>
                                        )}
                                    </div>

                                    {canHomologate && !lockedByEvaluation && !isRejecting && (
                                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                                            {submission.homologation_status !== 'approved' && (
                                                <button
                                                    type="button"
                                                    disabled={isBusy}
                                                    onClick={() => handleUpdateStatus(submission.id, 'approved')}
                                                    className="nb-btn nb-btn-primary px-2.5 py-1 text-xs"
                                                >
                                                    <Check className="size-3.5" />
                                                    Homologar
                                                </button>
                                            )}

                                            {submission.homologation_status !== 'rejected' && (
                                                <button
                                                    type="button"
                                                    disabled={isBusy}
                                                    onClick={() => {
                                                        setRejectingId(submission.id);
                                                        setRejectNotes(submission.homologation_notes ?? '');
                                                    }}
                                                    className="nb-btn nb-btn-danger px-2.5 py-1 text-xs"
                                                >
                                                    <X className="size-3.5" />
                                                    Indeferir
                                                </button>
                                            )}
                                        </div>
                                    )}
                                </div>

                                {isRejecting && (
                                    <div className="flex flex-col gap-2 border-t border-black/15 pt-3 dark:border-white/15">
                                        <label htmlFor={`reject-notes-${submission.id}`} className="text-xs font-extrabold uppercase">
                                            Justificativa do indeferimento <span className="text-rose-600">*</span>
                                        </label>
                                        <textarea
                                            id={`reject-notes-${submission.id}`}
                                            rows={2}
                                            className="nb-input"
                                            value={rejectNotes}
                                            onChange={(e) => setRejectNotes(e.target.value)}
                                            placeholder="Ex.: Repositório inacessível ou arquivo corrompido fora do edital"
                                            required
                                        />
                                        <div className="flex flex-wrap items-center gap-2">
                                            <button
                                                type="button"
                                                disabled={isBusy || rejectNotes.trim() === ''}
                                                onClick={() => handleUpdateStatus(submission.id, 'rejected', rejectNotes)}
                                                className="nb-btn nb-btn-danger px-3 py-1 text-xs"
                                            >
                                                Confirmar indeferimento
                                            </button>
                                            <button
                                                type="button"
                                                disabled={isBusy}
                                                onClick={() => setRejectingId(null)}
                                                className="nb-btn nb-btn-secondary px-3 py-1 text-xs"
                                            >
                                                Cancelar
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}
        </section>
    );
}
