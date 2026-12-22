import { ChallengeStatusBadge } from '@/components/scorebench/status-badge';
import { formatDateTime } from '@/lib/scorebench';
import { type EvaluatorPendingInvitation } from '@/types/scorebench';
import { router, usePage } from '@inertiajs/react';
import { Check, Clock, Mail, X } from 'lucide-react';
import { useState } from 'react';

interface PendingInvitationsPanelProps {
    invitations: EvaluatorPendingInvitation[];
}

export function PendingInvitationsPanel({ invitations }: PendingInvitationsPanelProps) {
    const pageErrors = usePage<{ errors: Record<string, string> }>().props.errors ?? {};
    const [processingId, setProcessingId] = useState<number | null>(null);
    const [decliningId, setDecliningId] = useState<number | null>(null);
    const [declineReason, setDeclineReason] = useState('');

    if (invitations.length === 0) {
        return null;
    }

    function handleAccept(invitationId: number): void {
        router.post(
            `/my-invitations/${invitationId}/accept`,
            {},
            {
                preserveScroll: true,
                onStart: () => setProcessingId(invitationId),
                onFinish: () => setProcessingId(null),
            },
        );
    }

    function handleConfirmDecline(invitationId: number): void {
        router.post(
            `/my-invitations/${invitationId}/decline`,
            { decline_reason: declineReason },
            {
                preserveScroll: true,
                onStart: () => setProcessingId(invitationId),
                onSuccess: () => {
                    setDecliningId(null);
                    setDeclineReason('');
                },
                onFinish: () => setProcessingId(null),
            },
        );
    }

    return (
        <section className="nb-card overflow-hidden p-0">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-black bg-amber-300 px-5 py-2.5 text-neutral-950">
                <div className="flex items-center gap-2">
                    <Mail className="size-4" />
                    <span className="font-mono text-xs font-black tracking-widest uppercase">
                        Convites pendentes para banca ({invitations.length})
                    </span>
                </div>
                <span className="text-[11px] font-extrabold uppercase">Aceite ou recuse antes da abertura</span>
            </div>

            <div className="flex flex-col gap-3 p-5">
                {pageErrors.invitation && (
                    <div className="nb-card-muted bg-rose-200 p-3 text-sm font-bold text-neutral-950">{pageErrors.invitation}</div>
                )}

                {invitations.map((invitation) => {
                    const isProcessing = processingId === invitation.id;
                    const isDeclining = decliningId === invitation.id;

                    return (
                        <div key={invitation.id} className="nb-card-muted flex flex-col gap-3 p-4">
                            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                                <div className="min-w-0 space-y-1.5">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <ChallengeStatusBadge status={invitation.challenge.status} label={invitation.challenge.status_label} />
                                        {invitation.challenge.track && <span className="nb-badge bg-sky-200">{invitation.challenge.track}</span>}
                                        <span className="text-xs font-bold opacity-70">Convidado por {invitation.inviter_name}</span>
                                    </div>

                                    <h3 className="text-base font-black">{invitation.challenge.title}</h3>

                                    {invitation.challenge.description && (
                                        <p className="line-clamp-2 text-xs opacity-80">{invitation.challenge.description}</p>
                                    )}

                                    <p className="inline-flex items-center gap-1.5 text-[11px] font-bold opacity-75">
                                        <Clock className="size-3.5" />
                                        Responder até {formatDateTime(invitation.expires_at)}
                                    </p>
                                </div>

                                {!isDeclining && (
                                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                                        <button
                                            type="button"
                                            disabled={isProcessing}
                                            onClick={() => handleAccept(invitation.id)}
                                            className="nb-btn nb-btn-primary text-xs"
                                        >
                                            <Check className="size-3.5" />
                                            {isProcessing ? 'Confirmando...' : 'Aceitar convite'}
                                        </button>

                                        <button
                                            type="button"
                                            disabled={isProcessing}
                                            onClick={() => {
                                                setDecliningId(invitation.id);
                                                setDeclineReason('');
                                            }}
                                            className="nb-btn nb-btn-secondary text-xs"
                                        >
                                            <X className="size-3.5" />
                                            Recusar
                                        </button>
                                    </div>
                                )}
                            </div>

                            {isDeclining && (
                                <div className="flex flex-col gap-2.5 border-t border-black/15 pt-3 dark:border-white/15">
                                    <label htmlFor={`decline-reason-${invitation.id}`} className="text-xs font-extrabold uppercase">
                                        Justificativa da recusa <span className="font-semibold normal-case opacity-60">(opcional)</span>
                                    </label>
                                    <textarea
                                        id={`decline-reason-${invitation.id}`}
                                        rows={2}
                                        className="nb-input"
                                        value={declineReason}
                                        onChange={(e) => setDeclineReason(e.target.value)}
                                        placeholder="Ex.: Sem disponibilidade no período ou conflito de interesse"
                                    />
                                    <div className="flex flex-wrap items-center gap-2">
                                        <button
                                            type="button"
                                            disabled={isProcessing}
                                            onClick={() => handleConfirmDecline(invitation.id)}
                                            className="nb-btn nb-btn-danger text-xs"
                                        >
                                            <X className="size-3.5" />
                                            {isProcessing ? 'Enviando...' : 'Confirmar recusa'}
                                        </button>
                                        <button
                                            type="button"
                                            disabled={isProcessing}
                                            onClick={() => setDecliningId(null)}
                                            className="nb-btn nb-btn-secondary text-xs"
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
        </section>
    );
}
