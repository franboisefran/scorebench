import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import TextLink from '@/components/text-link';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import AuthLayout from '@/layouts/auth-layout';
import { Head, useForm } from '@inertiajs/react';
import { LoaderCircle, ShieldCheck } from 'lucide-react';
import { type SubmitEventHandler } from 'react';

type LoginForm = {
    email: string;
    password: string;
    remember: boolean;
};

interface LoginProps {
    status?: string;
    canResetPassword: boolean;
}

export default function Login({ status, canResetPassword }: LoginProps) {
    const { data, setData, post, processing, errors, reset } = useForm<Required<LoginForm>>({
        email: '',
        password: '',
        remember: false,
    });

    const submit: SubmitEventHandler<HTMLFormElement> = (e) => {
        e.preventDefault();
        post(route('login'), {
            onFinish: () => reset('password'),
        });
    };

    return (
        <AuthLayout title="Entrar na sua conta" description="Informe seu e-mail e senha para acessar o ScoreBench">
            <Head title="Entrar" />

            {status && (
                <div className="nb-card-muted border-2 border-(--nb-ink) bg-lime-200 p-3 text-center text-sm font-bold text-neutral-950">
                    {status}
                </div>
            )}

            <form className="flex flex-col gap-5" onSubmit={submit}>
                <div className="grid gap-4">
                    <div className="grid gap-1.5">
                        <Label htmlFor="email" className="text-xs font-extrabold uppercase">
                            E-mail
                        </Label>
                        <input
                            id="email"
                            type="email"
                            required
                            autoFocus
                            tabIndex={1}
                            autoComplete="email"
                            value={data.email}
                            onChange={(e) => setData('email', e.target.value)}
                            placeholder="voce@exemplo.com"
                            className="nb-input"
                        />
                        <InputError message={errors.email} />
                    </div>

                    <div className="grid gap-1.5">
                        <div className="flex items-center justify-between">
                            <Label htmlFor="password" className="text-xs font-extrabold uppercase">
                                Senha
                            </Label>
                            {canResetPassword && (
                                <TextLink href={route('password.request')} className="text-xs font-bold" tabIndex={5}>
                                    Esqueceu a senha?
                                </TextLink>
                            )}
                        </div>
                        <PasswordInput
                            id="password"
                            required
                            tabIndex={2}
                            autoComplete="current-password"
                            value={data.password}
                            onChange={(e) => setData('password', e.target.value)}
                            placeholder="Sua senha"
                        />
                        <InputError message={errors.password} />
                    </div>

                    <div className="flex items-center space-x-2.5 pt-1">
                        <Checkbox
                            id="remember"
                            name="remember"
                            checked={data.remember}
                            onClick={() => setData('remember', !data.remember)}
                            tabIndex={3}
                        />
                        <Label htmlFor="remember" className="cursor-pointer text-sm font-semibold">
                            Manter conectado
                        </Label>
                    </div>

                    <button type="submit" className="nb-btn nb-btn-primary mt-2 w-full justify-center" tabIndex={4} disabled={processing}>
                        {processing && <LoaderCircle className="size-4 animate-spin" />}
                        Entrar
                    </button>
                </div>

                <div className="text-center text-sm opacity-85">
                    Ainda não tem conta?{' '}
                    <TextLink href={route('register')} tabIndex={5} className="font-extrabold">
                        Criar conta
                    </TextLink>
                </div>

                <div className="border-t-2 border-black/10 pt-4 text-center dark:border-white/10">
                    <TextLink
                        href={route('certificates.verify')}
                        tabIndex={6}
                        className="inline-flex items-center gap-1.5 text-xs font-bold opacity-75 transition-opacity hover:opacity-100"
                    >
                        <ShieldCheck className="size-3.5" />
                        Validar autenticidade de certificado
                    </TextLink>
                </div>
            </form>
        </AuthLayout>
    );
}
