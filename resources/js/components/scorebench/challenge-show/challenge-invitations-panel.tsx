import { InvitationStatusBadge } from '@/components/scorebench/status-badge';
import { formatDateTime } from '@/lib/scorebench';
import { type ChallengeInvitationItem, type ChallengeStatus, type EvaluatorSummary } from '@/types/scorebench';
import { router, useForm } from '@inertiajs/react';
import { CalendarClock, Eye, Mail, Send, Trash2, UserCheck, UserPlus, X } from 'lucide-react';
import { type SubmitEvent, useEffect, useState } from 'react';

interface ChallengeInvitationsPanelProps {
    challengeTitle: string;
    challengeSlug: string;
    challengeStatus: ChallengeStatus;
    invitationDeadline: string | null;
    isPastInvitationDeadline: boolean;
    availableEvaluators: EvaluatorSummary[];
    invitations: ChallengeInvitationItem[];
}

function getInvitationTimelineText(invitation: ChallengeInvitationItem): string {
    if (invitation.status === 'revoked') {
        return invitation.responded_at ? `Cancelado em ${formatDateTime(invitation.responded_at)}` : 'Convite cancelado pela coordenação';
    }

    if (invitation.status === 'accepted') {
        return invitation.responded_at ? `Aceito em ${formatDateTime(invitation.responded_at)}` : 'Convite aceito';
    }

    if (invitation.status === 'declined') {
        return invitation.responded_at ? `Recusado em ${formatDateTime(invitation.responded_at)}` : 'Convite recusado';
    }

    if (invitation.status === 'expired') {
        return `Expirou em ${formatDateTime(invitation.expires_at)}`;
    }

    return `Expira em ${formatDateTime(invitation.expires_at)}`;
}

export function ChallengeInvitationsPanel({
    challengeTitle,
    challengeSlug,
    challengeStatus,
    invitationDeadline,
    isPastInvitationDeadline,
    availableEvaluators,
    invitations,
}: ChallengeInvitationsPanelProps) {
    const [mode, setMode] = useState<'registered' | 'external'>(availableEvaluators.length > 0 ? 'registered' : 'external');
    const [revokingId, setRevokingId] = useState<number | null>(null);
    const [previewInvitation, setPreviewInvitation] = useState<ChallengeInvitationItem | null>(null);

    const form = useForm({
        evaluator_id: '',
        name: '',
        email: '',
        expires_in_days: '',
    });

    const errors = form.errors as Record<string, string | undefined>;
    const canInvite = challengeStatus !== 'closed';
    const hasBoardDeadline = invitationDeadline !== null;

    useEffect(() => {
        if (!previewInvitation) {
            return;
        }

        function handleKeyDown(event: KeyboardEvent): void {
            if (event.key === 'Escape') {
                setPreviewInvitation(null);
            }
        }

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [previewInvitation]);

    function handleSubmit(event: SubmitEvent<HTMLFormElement>): void {
        event.preventDefault();

        form.transform((data) => ({
            evaluator_id: mode === 'registered' && data.evaluator_id !== '' ? Number(data.evaluator_id) : null,
            name: mode === 'external' ? data.name : null,
            email: mode === 'external' ? data.email : null,
            expires_in_days: !hasBoardDeadline && data.expires_in_days !== '' ? Number(data.expires_in_days) : null,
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
            onSuccess: () => {
                if (previewInvitation?.id === invitationId) {
                    setPreviewInvitation(null);
                }
            },
            onFinish: () => setRevokingId(null),
        });
    }

    return (
        <>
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
                                Validade dos convites: {formatDateTime(invitationDeadline)}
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
                                className={`nb-tab ${mode === 'registered' ? 'nb-tab-active' : ''}`}
                            >
                                <UserCheck className="size-3.5" />
                                Avaliador cadastrado ({availableEvaluators.length})
                            </button>

                            <button
                                type="button"
                                onClick={() => setMode('external')}
                                className={`nb-tab ${mode === 'external' ? 'nb-tab-active' : ''}`}
                            >
                                <UserPlus className="size-3.5" />
                                Avaliador externo (por e-mail)
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} className="grid gap-3 sm:grid-cols-12">
                            {mode === 'registered' ? (
                                <div className={`flex flex-col gap-1 ${hasBoardDeadline ? 'sm:col-span-12' : 'sm:col-span-9'}`}>
                                    <label htmlFor="invite-evaluator-select" className="text-xs font-extrabold uppercase">
                                        Selecionar avaliador <span className="text-rose-600">*</span>
                                    </label>
                                    {availableEvaluators.length === 0 ? (
                                        <p className="rounded-md border-2 border-dashed border-black/30 px-3 py-2 text-xs font-semibold opacity-75">
                                            Todos os avaliadores cadastrados já estão confirmados ou com convite pendente - use a aba "Avaliador
                                            externo" para convidar por e-mail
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
                                    <div className={`flex flex-col gap-1 ${hasBoardDeadline ? 'sm:col-span-5' : 'sm:col-span-4'}`}>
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

                                    <div className={`flex flex-col gap-1 ${hasBoardDeadline ? 'sm:col-span-7' : 'sm:col-span-5'}`}>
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

                            {!hasBoardDeadline && (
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
                                        placeholder="7 (padrão)"
                                    />
                                </div>
                            )}

                            <div className="flex flex-wrap items-center justify-between gap-2 sm:col-span-12">
                                <button
                                    type="submit"
                                    disabled={form.processing || (mode === 'registered' && availableEvaluators.length === 0)}
                                    className="nb-btn nb-btn-primary text-xs"
                                >
                                    <Send className="size-3.5" />
                                    {form.processing ? 'Enviando convite...' : 'Enviar convite'}
                                </button>

                                {hasBoardDeadline && (
                                    <span className="text-[11px] font-semibold opacity-70">
                                        Prazo herdado automaticamente da configuração do desafio
                                    </span>
                                )}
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
                                        <InvitationStatusBadge status={invitation.status} label={invitation.status_label} />
                                    </div>
                                    <p className="font-mono text-xs opacity-75">{invitation.email}</p>
                                    <p className="text-[11px] opacity-70">{getInvitationTimelineText(invitation)}</p>
                                    {invitation.decline_reason && (
                                        <p className="rounded-xs border border-black/20 bg-rose-100 px-2.5 py-1 text-xs font-semibold text-neutral-950">
                                            Justificativa: {invitation.decline_reason}
                                        </p>
                                    )}
                                </div>

                                <div className="flex shrink-0 items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setPreviewInvitation(invitation)}
                                        className="nb-btn nb-btn-secondary px-2.5 py-1 text-xs"
                                    >
                                        <Eye className="size-3.5" />
                                        Ver convite
                                    </button>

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
                            </div>
                        ))}
                    </div>
                )}
            </section>

            {/* Modal de visualização do convite enviado ao avaliador */}
            {previewInvitation && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="invitation-preview-modal-title"
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
                    onClick={(event) => {
                        if (event.target === event.currentTarget) {
                            setPreviewInvitation(null);
                        }
                    }}
                >
                    <div className="nb-card w-full max-w-lg overflow-hidden p-0">
                        <div className="nb-topbar">
                            <span className="font-mono text-[11px] font-black tracking-widest uppercase opacity-75">
                                SCOREBENCH // CONVITE PARA A BANCA
                            </span>
                            <button
                                type="button"
                                onClick={() => setPreviewInvitation(null)}
                                aria-label="Fechar"
                                className="cursor-pointer rounded-xs p-0.5 opacity-75 hover:opacity-100"
                            >
                                <X className="size-4" />
                            </button>
                        </div>

                        <div className="flex flex-col gap-4 p-5">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                                <div className="space-y-0.5">
                                    <h3 id="invitation-preview-modal-title" className="text-lg font-black tracking-tight">
                                        {previewInvitation.name ?? 'Avaliador convidado'}
                                    </h3>
                                    <p className="font-mono text-xs opacity-75">{previewInvitation.email}</p>
                                </div>
                                <InvitationStatusBadge status={previewInvitation.status} label={previewInvitation.status_label} />
                            </div>

                            {/* Prévia da mensagem enviada por e-mail */}
                            <div className="nb-card-muted flex flex-col gap-2.5 p-4 text-xs">
                                <p className="font-mono text-[10px] font-black tracking-wider uppercase opacity-60">Prévia enviada ao avaliador</p>
                                <p className="font-bold">Olá, {previewInvitation.name ?? 'avaliador(a)'}!</p>
                                <p className="leading-relaxed opacity-85">
                                    Você foi convidado(a) para compor a banca avaliadora do desafio <strong>{challengeTitle}</strong> no ScoreBench!
                                    Aceite ou recuse o convite pelo link exclusivo enviado ao seu e-mail ou diretamente no painel da plataforma até{' '}
                                    <strong>{formatDateTime(previewInvitation.expires_at)}</strong>
                                </p>
                            </div>

                            <div className="grid gap-2.5 text-xs sm:grid-cols-2">
                                {previewInvitation.created_at && (
                                    <div className="nb-card-muted px-3 py-2">
                                        <p className="text-[10px] font-extrabold uppercase opacity-65">Enviado em</p>
                                        <p className="font-mono font-bold">{formatDateTime(previewInvitation.created_at)}</p>
                                    </div>
                                )}

                                <div className="nb-card-muted px-3 py-2">
                                    <p className="text-[10px] font-extrabold uppercase opacity-65">Validade do convite</p>
                                    <p className="font-mono font-bold">{formatDateTime(previewInvitation.expires_at)}</p>
                                </div>

                                {previewInvitation.responded_at && (
                                    <div className="nb-card-muted px-3 py-2 sm:col-span-2">
                                        <p className="text-[10px] font-extrabold uppercase opacity-65">
                                            {previewInvitation.status === 'revoked'
                                                ? 'Cancelado em'
                                                : previewInvitation.status === 'accepted'
                                                  ? 'Aceito em'
                                                  : 'Recusado em'}
                                        </p>
                                        <p className="font-mono font-bold">{formatDateTime(previewInvitation.responded_at)}</p>
                                    </div>
                                )}
                            </div>

                            {previewInvitation.decline_reason && (
                                <div className="rounded-sm border-2 border-black/25 bg-rose-100 px-3 py-2 text-xs text-neutral-950">
                                    <p className="text-[10px] font-black uppercase opacity-70">Justificativa da recusa</p>
                                    <p className="mt-0.5 font-semibold">{previewInvitation.decline_reason}</p>
                                </div>
                            )}

                            <p className="text-[11px] opacity-65">
                                Por segurança, o token de acesso do link é armazenado apenas em hash e entregue exclusivamente na caixa de entrada do
                                destinatário
                            </p>

                            <div className="flex items-center justify-end gap-2 border-t border-black/15 pt-3 dark:border-white/15">
                                {previewInvitation.status === 'pending' && (
                                    <button
                                        type="button"
                                        disabled={revokingId === previewInvitation.id}
                                        onClick={() => handleRevoke(previewInvitation.id)}
                                        className="nb-btn nb-btn-danger text-xs"
                                    >
                                        <Trash2 className="size-3.5" />
                                        Cancelar convite
                                    </button>
                                )}
                                <button type="button" onClick={() => setPreviewInvitation(null)} className="nb-btn nb-btn-secondary text-xs">
                                    Fechar
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
