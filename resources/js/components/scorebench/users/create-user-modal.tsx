import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import { PasswordRequirements, generateStrongPassword } from '@/components/scorebench/password-requirements';
import { type UserRole } from '@/types/scorebench';
import { useForm } from '@inertiajs/react';
import { Check, Copy, KeyRound, LoaderCircle, UserPlus, X } from 'lucide-react';
import { type SubmitEvent, useEffect, useState } from 'react';
import { type RoleOption } from './types';

interface CreateUserModalProps {
    open: boolean;
    roleOptions: RoleOption[];
    onClose: () => void;
}

export function CreateUserModal({ open, roleOptions, onClose }: CreateUserModalProps) {
    const [copiedPassword, setCopiedPassword] = useState(false);

    const { data, setData, post, processing, errors, reset, clearErrors } = useForm<{
        name: string;
        email: string;
        role: UserRole;
        password: string;
        password_confirmation: string;
    }>({
        name: '',
        email: '',
        role: 'evaluator',
        password: '',
        password_confirmation: '',
    });

    const hasConfirmation = data.password_confirmation.length > 0;
    const passwordsMatch = data.password !== '' && data.password === data.password_confirmation;

    useEffect(() => {
        if (!open) {
            return;
        }

        function handleKeyDown(event: KeyboardEvent): void {
            if (event.key !== 'Escape' || processing) {
                return;
            }

            clearErrors();
            setCopiedPassword(false);
            onClose();
        }

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [open, processing, clearErrors, onClose]);

    if (!open) {
        return null;
    }

    function handleClose(): void {
        if (processing) {
            return;
        }

        clearErrors();
        setCopiedPassword(false);
        onClose();
    }

    function handleCreateUser(event: SubmitEvent<HTMLFormElement>): void {
        event.preventDefault();
        post('/users', {
            preserveScroll: true,
            onSuccess: () => {
                reset('name', 'email', 'password', 'password_confirmation');
                setCopiedPassword(false);
                onClose();
            },
        });
    }

    function handleGeneratePassword(): void {
        const generated = generateStrongPassword(12);
        setData((prev) => ({
            ...prev,
            password: generated,
            password_confirmation: generated,
        }));
        setCopiedPassword(false);
    }

    async function handleCopyPassword(): Promise<void> {
        if (data.password === '') {
            return;
        }

        await navigator.clipboard.writeText(data.password);
        setCopiedPassword(true);
        window.setTimeout(() => setCopiedPassword(false), 2000);
    }

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-user-modal-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
            onClick={(event) => {
                if (event.target === event.currentTarget) {
                    handleClose();
                }
            }}
        >
            <div className="nb-card max-h-[90vh] w-full max-w-lg overflow-y-auto p-0">
                <div className="nb-topbar">
                    <span className="font-mono text-[11px] font-black tracking-widest uppercase opacity-75">SCOREBENCH // NOVO USUÁRIO</span>
                    <button
                        type="button"
                        onClick={handleClose}
                        disabled={processing}
                        aria-label="Fechar"
                        className="cursor-pointer rounded-xs p-0.5 opacity-70 hover:opacity-100 disabled:opacity-40"
                    >
                        <X className="size-4" />
                    </button>
                </div>

                <form onSubmit={handleCreateUser} className="flex flex-col gap-4 p-5">
                    <div>
                        <h2 id="create-user-modal-title" className="text-lg font-black tracking-tight">
                            Cadastrar nova conta
                        </h2>
                        <p className="mt-0.5 text-xs opacity-75">A conta já nasce verificada e pronta para acessar com o perfil selecionado</p>
                    </div>

                    <div className="flex flex-col gap-1.5">
                        <label htmlFor="name" className="text-xs font-extrabold uppercase">
                            Nome <span className="text-rose-600">*</span>
                        </label>
                        <input
                            id="name"
                            type="text"
                            className="nb-input"
                            value={data.name}
                            onChange={(e) => setData('name', e.target.value)}
                            placeholder="Digite o nome completo do usuário"
                            required
                        />
                        <InputError message={errors.name} />
                    </div>

                    <div className="flex flex-col gap-1.5">
                        <label htmlFor="email" className="text-xs font-extrabold uppercase">
                            E-mail <span className="text-rose-600">*</span>
                        </label>
                        <input
                            id="email"
                            type="email"
                            className="nb-input"
                            value={data.email}
                            onChange={(e) => setData('email', e.target.value)}
                            placeholder="usuario@scorebench.com"
                            required
                        />
                        <InputError message={errors.email} />
                    </div>

                    <div className="flex flex-col gap-1.5">
                        <label htmlFor="role" className="text-xs font-extrabold uppercase">
                            Perfil de acesso <span className="text-rose-600">*</span>
                        </label>
                        <select id="role" className="nb-input" value={data.role} onChange={(e) => setData('role', e.target.value as UserRole)}>
                            {roleOptions.map((option) => (
                                <option key={option.value} value={option.value}>
                                    {option.label}
                                </option>
                            ))}
                        </select>
                        <InputError message={errors.role} />
                    </div>

                    <div className="flex flex-col gap-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <label htmlFor="password" className="text-xs font-extrabold uppercase">
                                Senha inicial <span className="text-rose-600">*</span>
                            </label>

                            <div className="flex items-center gap-1.5">
                                <button
                                    type="button"
                                    onClick={handleGeneratePassword}
                                    disabled={processing}
                                    className="inline-flex cursor-pointer items-center gap-1 rounded-sm border-2 border-black bg-sky-200 px-2 py-0.5 text-[11px] font-extrabold text-neutral-950 shadow-[1px_1px_0_0_#000] transition-transform hover:-translate-x-0.5 hover:-translate-y-0.5 disabled:opacity-40"
                                >
                                    <KeyRound className="size-3" />
                                    Gerar
                                </button>
                                <button
                                    type="button"
                                    onClick={handleCopyPassword}
                                    disabled={data.password === '' || processing}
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
                            id="password"
                            value={data.password}
                            onChange={(e) => {
                                setData('password', e.target.value);
                                setCopiedPassword(false);
                            }}
                            disabled={processing}
                            placeholder="Mínimo 8 caracteres"
                            autoComplete="new-password"
                            required
                        />
                        <PasswordRequirements password={data.password} />
                        <InputError message={errors.password} />
                    </div>

                    <div className="flex flex-col gap-1.5">
                        <label htmlFor="password_confirmation" className="text-xs font-extrabold uppercase">
                            Confirmar senha <span className="text-rose-600">*</span>
                        </label>
                        <PasswordInput
                            id="password_confirmation"
                            value={data.password_confirmation}
                            onChange={(e) => setData('password_confirmation', e.target.value)}
                            disabled={processing}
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

                        <InputError message={errors.password_confirmation} />
                    </div>

                    <div className="flex items-center justify-end gap-2 border-t border-black/15 pt-3 dark:border-white/15">
                        <button type="button" onClick={handleClose} disabled={processing} className="nb-btn nb-btn-secondary text-xs">
                            Cancelar
                        </button>
                        <button
                            type="submit"
                            disabled={processing || (hasConfirmation && !passwordsMatch)}
                            className="nb-btn nb-btn-primary text-xs disabled:opacity-50"
                        >
                            {processing ? <LoaderCircle className="size-3.5 animate-spin" /> : <UserPlus className="size-3.5" />}
                            Cadastrar usuário
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
