import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import {
    PasswordRequirements,
    generateStrongPassword,
} from '@/components/scorebench/password-requirements';
import TextLink from '@/components/text-link';
import { Label } from '@/components/ui/label';
import AuthLayout from '@/layouts/auth-layout';
import { Head, useForm } from '@inertiajs/react';
import { Check, Copy, KeyRound, LoaderCircle, X } from 'lucide-react';
import { type SubmitEventHandler, useState } from 'react';

type RegisterForm = {
    name: string;
    email: string;
    password: string;
    password_confirmation: string;
};

export default function Register() {
    const [copiedPassword, setCopiedPassword] = useState(false);

    const { data, setData, post, processing, errors, reset } = useForm<Required<RegisterForm>>({
        name: '',
        email: '',
        password: '',
        password_confirmation: '',
    });

    const hasConfirmation = data.password_confirmation.length > 0;
    const passwordsMatch = data.password !== '' && data.password === data.password_confirmation;

    const submit: SubmitEventHandler = (e) => {
        e.preventDefault();
        post(route('register'), {
            onFinish: () => {
                reset('password', 'password_confirmation');
                setCopiedPassword(false);
            },
        });
    };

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
        <AuthLayout title="Criar conta" description="Cadastre-se para participar dos desafios técnicos do ScoreBench">
            <Head title="Criar conta" />

            <form className="flex flex-col gap-5" onSubmit={submit}>
                <div className="grid gap-4">
                    <div className="grid gap-1.5">
                        <Label htmlFor="name" className="text-xs font-extrabold uppercase">
                            Nome completo <span className="text-rose-600">*</span>
                        </Label>
                        <input
                            id="name"
                            type="text"
                            required
                            autoFocus
                            tabIndex={1}
                            autoComplete="name"
                            value={data.name}
                            onChange={(e) => setData('name', e.target.value)}
                            disabled={processing}
                            placeholder="Digite seu nome completo"
                            className="nb-input"
                        />
                        <InputError message={errors.name} />
                    </div>

                    <div className="grid gap-1.5">
                        <Label htmlFor="email" className="text-xs font-extrabold uppercase">
                            E-mail <span className="text-rose-600">*</span>
                        </Label>
                        <input
                            id="email"
                            type="email"
                            required
                            tabIndex={2}
                            autoComplete="email"
                            value={data.email}
                            onChange={(e) => setData('email', e.target.value)}
                            disabled={processing}
                            placeholder="seu@email.com"
                            className="nb-input"
                        />
                        <InputError message={errors.email} />
                    </div>

                    <div className="grid gap-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <Label htmlFor="password" className="text-xs font-extrabold uppercase">
                                Senha <span className="text-rose-600">*</span>
                            </Label>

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
                            required
                            tabIndex={3}
                            autoComplete="new-password"
                            value={data.password}
                            onChange={(e) => {
                                setData('password', e.target.value);
                                setCopiedPassword(false);
                            }}
                            disabled={processing}
                            placeholder="Crie uma senha"
                        />
                        <PasswordRequirements password={data.password} />
                        <InputError message={errors.password} />
                    </div>

                    <div className="grid gap-1.5">
                        <Label htmlFor="password_confirmation" className="text-xs font-extrabold uppercase">
                            Confirmar senha <span className="text-rose-600">*</span>
                        </Label>
                        <PasswordInput
                            id="password_confirmation"
                            required
                            tabIndex={4}
                            autoComplete="new-password"
                            value={data.password_confirmation}
                            onChange={(e) => setData('password_confirmation', e.target.value)}
                            disabled={processing}
                            placeholder="Repita a senha"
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

                    <button
                        type="submit"
                        className="nb-btn nb-btn-primary mt-2 w-full justify-center disabled:opacity-50"
                        tabIndex={5}
                        disabled={processing || (hasConfirmation && !passwordsMatch)}
                    >
                        {processing && <LoaderCircle className="size-4 animate-spin" />}
                        Criar conta
                    </button>
                </div>

                <div className="text-center text-sm opacity-85">
                    Já tem uma conta?{' '}
                    <TextLink href={route('login')} tabIndex={6} className="font-extrabold">
                        Entrar
                    </TextLink>
                </div>
            </form>
        </AuthLayout>
    );
}