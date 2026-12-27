import { HomologationTimeline } from '@/components/scorebench/homologation-timeline';
import { AppealStatusBadge, HomologationStatusBadge } from '@/components/scorebench/status-badge';
import { formatDateTime } from '@/lib/scorebench';
import { type AdminSubmissionItem, type EvaluatorSummary } from '@/types/scorebench';
import { Link } from '@inertiajs/react';
import { Check, Clock, ExternalLink, FileArchive, Gavel, History, RotateCcw, X } from 'lucide-react';
import { SubmissionAssignmentsSection } from './submission-assignments-section';

interface HomologationSubmissionCardProps {
    challengeSlug: string;
    submission: AdminSubmissionItem;
    evaluators: EvaluatorSummary[];
    evaluatorsPerSubmission: number;
    canManage: boolean;
    isBusy: boolean;
    historyOpen: boolean;
    onToggleHistory: (submissionId: number) => void;
    onApprove: (submission: AdminSubmissionItem) => void;
    onReject: (submission: AdminSubmissionItem) => void;
    onResolveAppeal: (submission: AdminSubmissionItem) => void;
    onRevert: (submission: AdminSubmissionItem) => void;
}

export function HomologationSubmissionCard({
    challengeSlug,
    submission,
    evaluators,
    evaluatorsPerSubmission,
    canManage,
    isBusy,
    historyOpen,
    onToggleHistory,
    onApprove,
    onReject,
    onResolveAppeal,
    onRevert,
}: HomologationSubmissionCardProps) {
    const isApproved = submission.homologation_status === 'approved';
    const isLocked = isApproved || submission.has_completed_evaluations || submission.is_definitively_rejected;
    const hasPendingAppeal = submission.appeal_status === 'pending';
    const isDecided = submission.homologation_status !== 'pending';

    return (
        <div className="nb-card-muted flex flex-col gap-3 p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                        <HomologationStatusBadge status={submission.homologation_status} label={submission.homologation_status_label} />

                        {submission.appeal_status !== 'none' && (
                            <AppealStatusBadge status={submission.appeal_status} label={submission.appeal_status_label} />
                        )}

                        {submission.homologation_status === 'rejected' &&
                            submission.appeal_status === 'none' &&
                            submission.is_definitively_rejected && <span className="nb-badge bg-zinc-200 text-neutral-950">Definitivo</span>}

                        {submission.homologation_status === 'rejected' &&
                            submission.appeal_status === 'none' &&
                            !submission.is_definitively_rejected &&
                            submission.appeal_allowed && (
                                <span className="nb-badge bg-sky-200 text-neutral-950">
                                    <Clock className="size-3" />
                                    {submission.allow_resubmission ? 'Ajuste liberado' : 'Recurso aberto'}
                                </span>
                            )}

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

                        {submission.has_archive && (
                            <a
                                href={`/submissions/${submission.id}/archive`}
                                className="inline-flex items-center gap-1 text-xs font-bold underline opacity-75"
                            >
                                <FileArchive className="size-3" />
                                ZIP
                            </a>
                        )}
                    </div>

                    <p className="text-xs font-semibold opacity-80">
                        {submission.candidate_name} ({submission.candidate_email}) • Enviada em {formatDateTime(submission.submitted_at)}
                    </p>

                    {submission.homologation_notes && (
                        <p
                            className={`rounded-xs border border-black/20 px-2.5 py-1 text-xs font-semibold text-neutral-950 ${
                                submission.homologation_status === 'rejected' ? 'bg-rose-100' : 'bg-emerald-100'
                            }`}
                        >
                            {submission.homologation_status === 'rejected' ? 'Motivo: ' : 'Observação: '}
                            {submission.homologation_notes}
                        </p>
                    )}

                    {submission.homologation_status === 'rejected' &&
                        submission.appeal_status === 'none' &&
                        submission.appeal_allowed &&
                        submission.appeal_deadline &&
                        !submission.appeal_window_expired && (
                            <p className="font-mono text-[11px] font-bold opacity-75">
                                Janela de recurso até {formatDateTime(submission.appeal_deadline)}
                            </p>
                        )}

                    {hasPendingAppeal && submission.appeal_reason && (
                        <p className="rounded-xs border border-black/20 bg-amber-100 px-2.5 py-1.5 text-xs font-semibold text-neutral-950">
                            <strong>Recurso do candidato:</strong> {submission.appeal_reason}
                        </p>
                    )}
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {submission.homologation_events.length > 0 && (
                        <button
                            type="button"
                            onClick={() => onToggleHistory(submission.id)}
                            className="nb-btn nb-btn-secondary px-2.5 py-1 text-xs"
                        >
                            <History className="size-3.5" />
                            Histórico ({submission.homologation_events.length})
                        </button>
                    )}

                    {canManage && !isLocked && (
                        <>
                            {hasPendingAppeal ? (
                                <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => onResolveAppeal(submission)}
                                    className="nb-btn nb-btn-primary px-2.5 py-1 text-xs"
                                >
                                    <Gavel className="size-3.5" />
                                    Analisar recurso
                                </button>
                            ) : !isDecided ? (
                                <>
                                    <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() => onApprove(submission)}
                                        className="nb-btn nb-btn-primary px-2.5 py-1 text-xs"
                                    >
                                        <Check className="size-3.5" />
                                        Homologar
                                    </button>

                                    <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() => onReject(submission)}
                                        className="nb-btn nb-btn-danger px-2.5 py-1 text-xs"
                                    >
                                        <X className="size-3.5" />
                                        Indeferir
                                    </button>
                                </>
                            ) : (
                                <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => onRevert(submission)}
                                    className="nb-btn nb-btn-secondary px-2.5 py-1 text-xs"
                                >
                                    <RotateCcw className="size-3.5" />
                                    Reverter
                                </button>
                            )}
                        </>
                    )}
                </div>
            </div>

            {historyOpen && submission.homologation_events.length > 0 && (
                <div className="border-t border-black/15 pt-3 dark:border-white/15">
                    <HomologationTimeline events={submission.homologation_events} />
                </div>
            )}

            {isApproved && (
                <SubmissionAssignmentsSection
                    challengeSlug={challengeSlug}
                    submission={submission}
                    evaluators={evaluators}
                    evaluatorsPerSubmission={evaluatorsPerSubmission}
                    canManage={canManage}
                />
            )}
        </div>
    );
}