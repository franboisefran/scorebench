import { formatDateTime } from '@/lib/scorebench';
import { type ChallengeInvitationItem, type ChallengeStatus, type EvaluatorSummary } from '@/types/scorebench';
import { router, useForm } from '@inertiajs/react';
import { CalendarClock, Mail, Send, Trash2, UserCheck, UserPlus } from 'lucide-react';
import { type SubmitEvent, useState } from 'react';

interface ChallengeInvitationsPanelProps {
    challengeSlug: string;
    challengeStatus: ChallengeStatus;
    invitationDeadline: string | null;
    isPastInvitationDeadline: boolean;
    availableEvaluators: EvaluatorSummary[];
    invitations: ChallengeInvitationItem[];
}

const STATUS_BADGE_STYLES: Record<ChallengeInvitationItem['status'], string> = {
    pending: 'bg-amber-300',
    accepted: 'bg-emerald-300',
    declined: 'bg-rose-300',
    revoked: 'bg-neutral-300',
    expired: 'bg-orange-200',
};

export function ChallengeInvitationsPanel({
    challengeSlug,
    challengeStatus,
    invitationDeadline,
    isPastInvitationDeadline,
    availableEvaluators,
    invitations,
}: ChallengeInvitationsPanelProps) {
    const [mode, setMode] = useState<'registered' | 'external'>(availableEvaluators.length > 0 ? 'registered' : 'external');
    const [revokingId, setRevokingId] = useState<number | null>(null);

    const form = useForm({
        evaluator_id: '',
        name: '',
        email: '',
        expires_in_days: '',
    });

    const errors = form.errors as Record<string, string | undefined>;
    const canInvite = challengeStatus !== 'closed';

    function handleSubmit(event: SubmitEvent<HTMLFormElement>): void {
        event.preventDefault();

        form.transform((data) => ({
            evaluator_id: mode === 'registered' && data.evaluator_id !== '' ? Number(data.evaluator_id) : null,
            name: mode === 'external' ? data.name : null,
            email: mode === 'external' ? data.email : null,
            expires_in_days: data.expires_in_days !== '' ? Number(data.expires_in_days) : null,
        }));

        form.post(`/challenges/${challengeSlug}/invitations`, {
            preserveScroll: true,
            onSuccess: () => form.reset('evaluator_id', 'name', 'email', 'expires_in_days'),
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
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                    <div className="flex items-center gap-2">
                        <Mail className="size-4" />
                        <h2 className="text-base font-black uppercase">Convites da banca avaliadora</h2>
                    </div>
                    <p className="text-xs opacity-75">
                        Avaliadores só entram na banca confirmada após aceitar o convite — pela plataforma ou pelo link enviado por e-mail
                    </p>
                </div>

                {invitationDeadline && (
                    <div
                        className={`nb-card-muted flex items-center gap-2 px-3 py-1.5 text-xs font-bold ${isPastInvitationDeadline ? 'bg-rose-200 text-neutral-950' : ''}`}
                    >
                        <CalendarClock className="size-3.5 shrink-0" />
                        <span>
                            Prazo da banca: {formatDateTime(invitationDeadline)}
                            {isPastInvitationDeadline ? ' (expirado)' : ''}
                        </span>
                    </div>
                )}
            </div>

            {canInvite && (
                <div className="nb-card-muted flex flex-col gap-3 p-4">
                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            type="button"
                            onClick={() => setMode('registered')}
                            className={`cursor-pointer rounded-md border-2 px-3 py-1.5 text-xs font-extrabold transition-all ${
                                mode === 'registered'
                                    ? 'border-black bg-amber-300 text-neutral-950 shadow-[2px_2px_0_0_#000]'
                                    : 'border-black/25 bg-white hover:border-black dark:border-neutral-700 dark:bg-neutral-900'
                            }`}
                        >
                            <span className="inline-flex items-center gap-1.5">
                                <UserCheck className="size-3.5" />
                                Avaliador cadastrado ({availableEvaluators.length})
                            </span>
                        </button>

                        <button
                            type="button"
                            onClick={() => setMode('external')}
                            className={`cursor-pointer rounded-md border-2 px-3 py-1.5 text-xs font-extrabold transition-all ${
                                mode === 'external'
                                    ? 'border-black bg-sky-300 text-neutral-950 shadow-[2px_2px_0_0_#000]'
                                    : 'border-black/25 bg-white hover:border-black dark:border-neutral-700 dark:bg-neutral-900'
                            }`}
                        >
                            <span className="inline-flex items-center gap-1.5">
                                <UserPlus className="size-3.5" />
                                Avaliador externo (por e-mail)
                            </span>
                        </button>
                    </div>

                    <form onSubmit={handleSubmit} className="grid gap-3 sm:grid-cols-12">
                        {mode === 'registered' ? (
                            <div className="flex flex-col gap-1 sm:col-span-9">
                                <label htmlFor="invite-evaluator-select" className="text-xs font-extrabold uppercase">
                                    Selecionar avaliador <span className="text-rose-600">*</span>
                                </label>
                                {availableEvaluators.length === 0 ? (
                                    <p className="rounded-md border-2 border-dashed border-black/30 px-3 py-2 text-xs font-semibold opacity-75">
                                        Todos os avaliadores cadastrados já estão confirmados ou com convite pendente - use a aba "Avaliador externo"
                                        para convidar por e-mail
                                    </p>
                                ) : (
                                    <select
                                        id="invite-evaluator-select"
                                        className="nb-input"
                                        value={form.data.evaluator_id}
                                        onChange={(e) => form.setData('evaluator_id', e.target.value)}
                                        required
                                    >
                                        <option value="">Escolha um avaliador cadastrado...</option>
                                        {availableEvaluators.map((evaluator) => (
                                            <option key={evaluator.id} value={evaluator.id}>
                                                {evaluator.name} ({evaluator.email})
                                            </option>
                                        ))}
                                    </select>
                                )}
                                {(errors.evaluator_id || errors.invitation_email) && (
                                    <p className="text-xs font-bold text-rose-600">{errors.invitation_email ?? errors.evaluator_id}</p>
                                )}
                            </div>
                        ) : (
                            <>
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
                            </>
                        )}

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
                                onChange={(e) => form.setData('expires_in_days', e.target.value)}
                                placeholder={invitationDeadline ? 'Prazo da banca' : '7 (padrão)'}
                            />
                        </div>

                        <div className="sm:col-span-12">
                            <button
                                type="submit"
                                disabled={form.processing || (mode === 'registered' && availableEvaluators.length === 0)}
                                className="nb-btn nb-btn-primary"
                            >
                                <Send className="size-4" />
                                {form.processing ? 'Enviando convite...' : 'Enviar convite'}
                            </button>
                        </div>
                    </form>
                </div>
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
