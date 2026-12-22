import { formatDateTime } from '@/lib/scorebench';
import { type ChallengeStatus } from '@/types/scorebench';
import { router, useForm } from '@inertiajs/react';
import { Mail, Send, Trash2 } from 'lucide-react';
import { type SubmitEvent, useState } from 'react';

export interface ChallengeInvitationItem {
    id: number;
    name: string | null;
    email: string;
    status: 'pending' | 'accepted' | 'declined' | 'revoked' | 'expired';
    status_label: string;
    decline_reason: string | null;
    expires_at: string;
    responded_at: string | null;
    created_at: string | null;
}

interface ChallengeInvitationsPanelProps {
    challengeSlug: string;
    challengeStatus: ChallengeStatus;
    invitations: ChallengeInvitationItem[];
}

const STATUS_BADGE_STYLES: Record<ChallengeInvitationItem['status'], string> = {
    pending: 'bg-amber-300',
    accepted: 'bg-emerald-300',
    declined: 'bg-rose-300',
    revoked: 'bg-neutral-300',
    expired: 'bg-orange-200',
};

export function ChallengeInvitationsPanel({ challengeSlug, challengeStatus, invitations }: ChallengeInvitationsPanelProps) {
    const [revokingId, setRevokingId] = useState<number | null>(null);

    const form = useForm({
        name: '',
        email: '',
        expires_in_days: 7,
    });

    const errors = form.errors as Record<string, string | undefined>;
    const canInvite = challengeStatus !== 'closed';

    function handleSubmit(event: SubmitEvent<HTMLFormElement>): void {
        event.preventDefault();

        form.post(`/challenges/${challengeSlug}/invitations`, {
            preserveScroll: true,
            onSuccess: () => form.reset('name', 'email'),
        });
    }

    function handleRevoke(invitationId: number): void {
        router.delete(`/challenges/${challengeSlug}/invitations/${invitationId}`, {
            preserveScroll: true,
            onStart: () => setRevokingId(invitationId),
            onFinish: () => setRevokingId(null),
        });
    }

    return (
        <section className="nb-card flex flex-col gap-4 p-5">
            <div className="space-y-1">
                <div className="flex items-center gap-2">
                    <Mail className="size-4" />
                    <h2 className="text-base font-black uppercase">Convites por e-mail para avaliadores</h2>
                </div>
                <p className="text-xs opacity-75">
                    Convide avaliadores já cadastrados ou especialistas externos — o link permite criar a conta ou recusar com justificativa
                </p>
            </div>

            {canInvite && (
                <form onSubmit={handleSubmit} className="nb-card-muted grid gap-3 p-4 sm:grid-cols-12">
                    <div className="flex flex-col gap-1 sm:col-span-4">
                        <label htmlFor="invite-evaluator-name" className="text-xs font-extrabold uppercase">
                            Nome <span className="font-semibold normal-case opacity-60">(opcional)</span>
                        </label>
                        <input
                            id="invite-evaluator-name"
                            type="text"
                            className="nb-input"
                            value={form.data.name}
                            onChange={(e) => form.setData('name', e.target.value)}
                            placeholder="Ex.: Ana Paula"
                        />
                        {errors.name && <p className="text-xs font-bold text-rose-600">{errors.name}</p>}
                    </div>

                    <div className="flex flex-col gap-1 sm:col-span-5">
                        <label htmlFor="invite-evaluator-email" className="text-xs font-extrabold uppercase">
                            E-mail do avaliador <span className="text-rose-600">*</span>
                        </label>
                        <input
                            id="invite-evaluator-email"
                            type="email"
                            className="nb-input"
                            value={form.data.email}
                            onChange={(e) => form.setData('email', e.target.value)}
                            placeholder="avaliador@empresa.com"
                            required
                        />
                        {(errors.email || errors.invitation_email) && (
                            <p className="text-xs font-bold text-rose-600">{errors.invitation_email ?? errors.email}</p>
                        )}
                    </div>

                    <div className="flex flex-col gap-1 sm:col-span-3">
                        <label htmlFor="invite-expires-days" className="text-xs font-extrabold uppercase">
                            Validade (dias)
                        </label>
                        <input
                            id="invite-expires-days"
                            type="number"
                            min={1}
                            max={30}
                            className="nb-input"
                            value={form.data.expires_in_days}
                            onChange={(e) => form.setData('expires_in_days', Number(e.target.value))}
                        />
                    </div>

                    <div className="sm:col-span-12">
                        <button type="submit" disabled={form.processing} className="nb-btn nb-btn-primary">
                            <Send className="size-4" />
                            {form.processing ? 'Enviando convite...' : 'Enviar convite por e-mail'}
                        </button>
                    </div>
                </form>
            )}

            {invitations.length === 0 ? (
                <p className="text-xs opacity-70">Nenhum convite enviado para este desafio ainda</p>
            ) : (
                <div className="flex flex-col gap-2.5">
                    {invitations.map((invitation) => (
                        <div key={invitation.id} className="nb-card-muted flex flex-wrap items-start justify-between gap-3 p-3.5">
                            <div className="min-w-0 space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-sm font-black">{invitation.name ?? invitation.email}</span>
                                    <span className={`nb-badge ${STATUS_BADGE_STYLES[invitation.status]}`}>{invitation.status_label}</span>
                                </div>
                                <p className="font-mono text-xs opacity-75">{invitation.email}</p>
                                <p className="text-[11px] opacity-70">
                                    Expira em {formatDateTime(invitation.expires_at)}
                                    {invitation.responded_at ? ` • Respondido em ${formatDateTime(invitation.responded_at)}` : ''}
                                </p>
                                {invitation.decline_reason && (
                                    <p className="rounded-xs border border-black/20 bg-rose-100 px-2.5 py-1 text-xs font-semibold text-neutral-950">
                                        Justificativa: {invitation.decline_reason}
                                    </p>
                                )}
                            </div>

                            {invitation.status === 'pending' && (
                                <button
                                    type="button"
                                    disabled={revokingId === invitation.id}
                                    onClick={() => handleRevoke(invitation.id)}
                                    className="nb-btn nb-btn-danger px-2.5 py-1 text-xs"
                                >
                                    <Trash2 className="size-3.5" />
                                    Cancelar
                                </button>
                            )}
                        </div>
                    ))}
                </div>
            )}
        </section>
    );
}
