import AppLogo from '@/components/app-logo';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import { PasswordRequirements, generateStrongPassword } from '@/components/scorebench/password-requirements';
import { formatDateTime } from '@/lib/scorebench';
import { Head, Link, useForm } from '@inertiajs/react';
import { AlertTriangle, Check, CheckCircle2, Clock, Copy, KeyRound, Mail, UserCheck, X, XCircle } from 'lucide-react';
import { type SubmitEvent, useState } from 'react';

type InvitationState = 'pending' | 'accepted' | 'declined' | 'revoked' | 'expired' | 'challenge_closed' | 'not_found';

interface InvitationPayload {
    name: string | null;
    email: string;
    status: string;
    status_label: string;
    decline_reason: string | null;
    expires_at: string;
    inviter_name: string;
    challenge: {
        title: string;
        slug: string;
        description: string | null;
        track: string | null;
    };
}

interface InvitationShowPageProps {
    token: string;
    state: InvitationState;
    userExists: boolean;
    invitation: InvitationPayload | null;
}

export default function InvitationShowPage({ token, state, userExists, invitation }: InvitationShowPageProps) {
    const [showDeclineForm, setShowDeclineForm] = useState(false);
    const [copiedPassword, setCopiedPassword] = useState(false);

    const acceptForm = useForm({
        name: invitation?.name ?? '',
        password: '',
        password_confirmation: '',
    });

    const declineForm = useForm({
        decline_reason: '',
    });

    const acceptErrors = acceptForm.errors as Record<string, string | undefined>;
    const declineErrors = declineForm.errors as Record<string, string | undefined>;
    const hasConfirmation = acceptForm.data.password_confirmation.length > 0;
    const passwordsMatch = acceptForm.data.password !== '' && acceptForm.data.password === acceptForm.data.password_confirmation;

    function handleGeneratePassword(): void {
        const generated = generateStrongPassword(12);
        acceptForm.setData((prev) => ({
            ...prev,
            password: generated,
            password_confirmation: generated,
        }));
        setCopiedPassword(false);
    }

    async function handleCopyPassword(): Promise<void> {
        if (acceptForm.data.password === '') {
            return;
        }

        await navigator.clipboard.writeText(acceptForm.data.password);
        setCopiedPassword(true);
        window.setTimeout(() => setCopiedPassword(false), 2000);
    }

    function handleAccept(event: SubmitEvent<HTMLFormElement>): void {
        event.preventDefault();
        acceptForm.post(`/invitations/${token}/accept`);
    }

    function handleDecline(event: SubmitEvent<HTMLFormElement>): void {
        event.preventDefault();
        declineForm.post(`/invitations/${token}/decline`);
    }

    return (
        <div className="nb-paper-grid flex min-h-screen flex-col items-center justify-center px-4 py-10">
            <Head title="Convite de avaliador" />

            <div className="w-full max-w-xl space-y-5">
                <div className="flex items-center justify-between">
                    <Link href="/" className="flex items-center gap-2">
                        <AppLogo />
                    </Link>
                    <Link href="/login" className="nb-btn nb-btn-secondary text-xs">
                        Ir para login
                    </Link>
                </div>

                <div className="nb-card overflow-hidden p-0">
                    <div className="flex items-center justify-between border-b-2 border-black bg-amber-300 px-5 py-2.5 text-neutral-950">
                        <span className="font-mono text-xs font-black tracking-widest uppercase">SCOREBENCH // CONVITE DE BANCA</span>
                        <Mail className="size-4" />
                    </div>

                    <div className="space-y-5 p-6">
                        {state === 'not_found' || !invitation ? (
                            <div className="space-y-3 text-center">
                                <div className="mx-auto flex size-12 items-center justify-center rounded-md border-2 border-black bg-rose-300 text-neutral-950">
                                    <XCircle className="size-6" />
                                </div>
                                <h1 className="text-xl font-black">Convite não encontrado</h1>
                                <p className="text-sm opacity-75">
                                    Este link de convite é inválido ou foi digitado incorretamente - peça um novo convite ao administrador do desafio
                                </p>
                            </div>
                        ) : (
                            <>
                                <div className="space-y-2">
                                    <p className="text-xs font-extrabold uppercase opacity-70">Convidado por {invitation.inviter_name}</p>
                                    <h1 className="text-2xl font-black tracking-tight">{invitation.challenge.title}</h1>
                                    <div className="flex flex-wrap items-center gap-2">
                                        {invitation.challenge.track && <span className="nb-badge bg-amber-200">{invitation.challenge.track}</span>}
                                        <span className="nb-code">{invitation.email}</span>
                                    </div>
                                    {invitation.challenge.description && (
                                        <p className="pt-1 text-sm leading-relaxed opacity-80">{invitation.challenge.description}</p>
                                    )}
                                </div>

                                {state === 'accepted' && (
                                    <div className="nb-card-muted flex items-start gap-3 bg-emerald-200 p-4 text-neutral-950">
                                        <CheckCircle2 className="mt-0.5 size-5 shrink-0" />
                                        <div className="space-y-1 text-sm">
                                            <p className="font-black uppercase">Convite já aceito</p>
                                            <p className="font-medium">
                                                Você já está vinculado como avaliador deste desafio - acesse sua conta para conferir as alocações
                                            </p>
                                        </div>
                                    </div>
                                )}

                                {state === 'declined' && (
                                    <div className="nb-card-muted flex items-start gap-3 bg-rose-200 p-4 text-neutral-950">
                                        <XCircle className="mt-0.5 size-5 shrink-0" />
                                        <div className="space-y-1 text-sm">
                                            <p className="font-black uppercase">Convite recusado</p>
                                            <p className="font-medium">Sua recusa foi registrada para o administrador do desafio</p>
                                            {invitation.decline_reason && (
                                                <p className="pt-1 text-xs">
                                                    <strong>Justificativa:</strong> {invitation.decline_reason}
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                )}

                                {(state === 'expired' || state === 'revoked' || state === 'challenge_closed') && (
                                    <div className="nb-card-muted flex items-start gap-3 bg-amber-200 p-4 text-neutral-950">
                                        <AlertTriangle className="mt-0.5 size-5 shrink-0" />
                                        <div className="space-y-1 text-sm">
                                            <p className="font-black uppercase">
                                                {state === 'expired'
                                                    ? 'Convite expirado'
                                                    : state === 'revoked'
                                                      ? 'Convite cancelado'
                                                      : 'Desafio encerrado'}
                                            </p>
                                            <p className="font-medium">
                                                {state === 'expired'
                                                    ? `O prazo deste convite encerrou em ${formatDateTime(invitation.expires_at)}. Solicite um novo link ao administrador`
                                                    : state === 'revoked'
                                                      ? 'Este convite foi cancelado pelo administrador antes de ser respondido'
                                                      : 'Este desafio já foi encerrado e não aceita novos avaliadores'}
                                            </p>
                                        </div>
                                    </div>
                                )}

                                {state === 'pending' && (
                                    <div className="space-y-4 border-t-2 border-black/15 pt-4 dark:border-white/15">
                                        <div className="flex items-center gap-2 text-xs font-bold opacity-75">
                                            <Clock className="size-4 shrink-0" />
                                            <span>Válido até {formatDateTime(invitation.expires_at)}</span>
                                        </div>

                                        {(acceptErrors.invitation || declineErrors.invitation) && (
                                            <div className="nb-card-muted bg-rose-200 p-3 text-sm font-bold text-neutral-950">
                                                {acceptErrors.invitation ?? declineErrors.invitation}
                                            </div>
                                        )}

                                        {!showDeclineForm ? (
                                            <form onSubmit={handleAccept} className="space-y-4">
                                                {userExists ? (
                                                    <div className="nb-card-muted p-4 text-sm">
                                                        Já encontramos uma conta de avaliador vinculada a <strong>{invitation.email}</strong> - clique
                                                        abaixo para confirmar sua entrada na banca deste desafio
                                                    </div>
                                                ) : (
                                                    <div className="space-y-4">
                                                        <p className="text-xs font-extrabold uppercase opacity-75">
                                                            Complete seus dados para criar sua conta de avaliador
                                                        </p>

                                                        <div className="grid gap-1.5">
                                                            <label htmlFor="invite-name" className="text-xs font-extrabold uppercase">
                                                                Nome completo <span className="text-rose-600">*</span>
                                                            </label>
                                                            <input
                                                                id="invite-name"
                                                                type="text"
                                                                className="nb-input"
                                                                value={acceptForm.data.name}
                                                                onChange={(e) => acceptForm.setData('name', e.target.value)}
                                                                disabled={acceptForm.processing}
                                                                placeholder="Seu nome completo"
                                                                required
                                                            />
                                                            <InputError message={acceptForm.errors.name} />
                                                        </div>

                                                        <div className="grid gap-1.5">
                                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                                <label htmlFor="invite-password" className="text-xs font-extrabold uppercase">
                                                                    Senha <span className="text-rose-600">*</span>
                                                                </label>

                                                                <div className="flex items-center gap-1.5">
                                                                    <button
                                                                        type="button"
                                                                        onClick={handleGeneratePassword}
                                                                        disabled={acceptForm.processing}
                                                                        className="inline-flex cursor-pointer items-center gap-1 rounded-sm border-2 border-black bg-sky-200 px-2 py-0.5 text-[11px] font-extrabold text-neutral-950 shadow-[1px_1px_0_0_#000] transition-transform hover:-translate-x-0.5 hover:-translate-y-0.5 disabled:opacity-40"
                                                                    >
                                                                        <KeyRound className="size-3" />
                                                                        Gerar
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        onClick={handleCopyPassword}
                                                                        disabled={acceptForm.data.password === '' || acceptForm.processing}
                                                                        className="inline-flex cursor-pointer items-center gap-1 rounded-sm border-2 border-black bg-[#fbf8f2] px-2 py-0.5 text-[11px] font-extrabold text-neutral-950 shadow-[1px_1px_0_0_#000] transition-transform hover:-translate-x-0.5 hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-40"
                                                                    >
                                                                        {copiedPassword ? (
                                                                            <>
                                                                                <Check className="size-3" />
                                                                                Copiada
                                                                            </>
                                                                        ) : (
                                                                            <>
                                                                                <Copy className="size-3" />
                                                                                Copiar
                                                                            </>
                                                                        )}
                                                                    </button>
                                                                </div>
                                                            </div>

                                                            <PasswordInput
                                                                id="invite-password"
                                                                value={acceptForm.data.password}
                                                                onChange={(e) => {
                                                                    acceptForm.setData('password', e.target.value);
                                                                    setCopiedPassword(false);
                                                                }}
                                                                disabled={acceptForm.processing}
                                                                placeholder="Crie uma senha"
                                                                autoComplete="new-password"
                                                                required
                                                            />
                                                            <PasswordRequirements password={acceptForm.data.password} />
                                                            <InputError message={acceptForm.errors.password} />
                                                        </div>

                                                        <div className="grid gap-1.5">
                                                            <label
                                                                htmlFor="invite-password-confirmation"
                                                                className="text-xs font-extrabold uppercase"
                                                            >
                                                                Confirmar senha <span className="text-rose-600">*</span>
                                                            </label>
                                                            <PasswordInput
                                                                id="invite-password-confirmation"
                                                                value={acceptForm.data.password_confirmation}
                                                                onChange={(e) => acceptForm.setData('password_confirmation', e.target.value)}
                                                                disabled={acceptForm.processing}
                                                                placeholder="Repita a senha"
                                                                autoComplete="new-password"
                                                                required
                                                            />

                                                            {hasConfirmation && (
                                                                <div
                                                                    className={`flex items-center gap-1.5 rounded-sm border px-2 py-1 text-[11px] font-bold transition-colors ${
                                                                        passwordsMatch
                                                                            ? 'border-black bg-lime-200 text-neutral-950 dark:border-lime-400 dark:bg-lime-950/60 dark:text-lime-200'
                                                                            : 'border-rose-600 bg-rose-100 text-rose-800 dark:border-rose-500 dark:bg-rose-950/60 dark:text-rose-200'
                                                                    }`}
                                                                >
                                                                    {passwordsMatch ? (
                                                                        <>
                                                                            <Check className="size-3.5 shrink-0 stroke-3" />
                                                                            <span>As senhas coincidem</span>
                                                                        </>
                                                                    ) : (
                                                                        <>
                                                                            <X className="size-3.5 shrink-0 stroke-3" />
                                                                            <span>As senhas não coincidem</span>
                                                                        </>
                                                                    )}
                                                                </div>
                                                            )}

                                                            <InputError message={acceptForm.errors.password_confirmation} />
                                                        </div>
                                                    </div>
                                                )}

                                                <div className="flex flex-wrap items-center gap-3 pt-1">
                                                    <button
                                                        type="submit"
                                                        disabled={acceptForm.processing || (!userExists && hasConfirmation && !passwordsMatch)}
                                                        className="nb-btn nb-btn-primary disabled:opacity-50"
                                                    >
                                                        <UserCheck className="size-4" />
                                                        {acceptForm.processing
                                                            ? 'Confirmando...'
                                                            : userExists
                                                              ? 'Aceitar convite'
                                                              : 'Criar conta e aceitar convite'}
                                                    </button>

                                                    <button
                                                        type="button"
                                                        onClick={() => setShowDeclineForm(true)}
                                                        className="nb-btn nb-btn-secondary"
                                                    >
                                                        Recusar convite
                                                    </button>
                                                </div>
                                            </form>
                                        ) : (
                                            <form onSubmit={handleDecline} className="space-y-3">
                                                <div className="space-y-1">
                                                    <label htmlFor="decline-reason" className="text-xs font-extrabold uppercase">
                                                        Justificativa da recusa{' '}
                                                        <span className="font-semibold normal-case opacity-60">(opcional)</span>
                                                    </label>
                                                    <textarea
                                                        id="decline-reason"
                                                        rows={3}
                                                        className="nb-input"
                                                        value={declineForm.data.decline_reason}
                                                        onChange={(e) => declineForm.setData('decline_reason', e.target.value)}
                                                        placeholder="Ex.: Sem disponibilidade nesta semana ou conflito de interesse"
                                                    />
                                                    <InputError message={declineForm.errors.decline_reason} />
                                                </div>

                                                <div className="flex flex-wrap items-center gap-3">
                                                    <button type="submit" disabled={declineForm.processing} className="nb-btn nb-btn-danger">
                                                        <XCircle className="size-4" />
                                                        {declineForm.processing ? 'Enviando...' : 'Confirmar recusa'}
                                                    </button>

                                                    <button
                                                        type="button"
                                                        onClick={() => setShowDeclineForm(false)}
                                                        className="nb-btn nb-btn-secondary"
                                                    >
                                                        Voltar
                                                    </button>
                                                </div>
                                            </form>
                                        )}
                                    </div>
                                )}
                            </>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
