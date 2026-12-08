import InputError from '@/components/input-error';
import TextLink from '@/components/text-link';
import { Label } from '@/components/ui/label';
import AuthLayout from '@/layouts/auth-layout';
import { Head, useForm } from '@inertiajs/react';
import { LoaderCircle } from 'lucide-react';
import { type SubmitEventHandler } from 'react';
import PasswordInput from '@/components/password-input';
import { PasswordRequirements } from '@/components/scorebench/password-requirements';

type RegisterForm = {
    name: string;
    email: string;
    password: string;
    password_confirmation: string;
};

export default function Register() {
    const { data, setData, post, processing, errors, reset } = useForm<Required<RegisterForm>>({
        name: '',
        email: '',
        password: '',
        password_confirmation: '',
    });

    const submit: SubmitEventHandler = (e) => {
        e.preventDefault();
        post(route('register'), {
            onFinish: () => reset('password', 'password_confirmation'),
        });
    };

    return (
        <AuthLayout title="Criar conta" description="Cadastre-se para participar dos desafios técnicos do ScoreBench.">
            <Head title="Criar conta" />

            <form className="flex flex-col gap-5" onSubmit={submit}>
                <div className="grid gap-4">
                    <div className="grid gap-1.5">
                        <Label htmlFor="name" className="text-xs font-extrabold uppercase">
                            Nome completo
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
                            placeholder="Seu nome"
                            className="nb-input"
                        />
                        <InputError message={errors.name} />
                    </div>

                    <div className="grid gap-1.5">
                        <Label htmlFor="email" className="text-xs font-extrabold uppercase">
                            E-mail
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
                            placeholder="voce@exemplo.com"
                            className="nb-input"
                        />
                        <InputError message={errors.email} />
                    </div>

                    <div className="grid gap-1.5">
                        <Label htmlFor="password" className="text-xs font-extrabold uppercase">
                            Senha
                        </Label>
                        <PasswordInput
                            id="password"
                            required
                            tabIndex={3}
                            autoComplete="new-password"
                            value={data.password}
                            onChange={(e) => setData('password', e.target.value)}
                            disabled={processing}
                            placeholder="Crie uma senha"
                        />
                        <PasswordRequirements password={data.password} />
                        <InputError message={errors.password} />
                    </div>

                    <div className="grid gap-1.5">
                        <Label htmlFor="password_confirmation" className="text-xs font-extrabold uppercase">
                            Confirmar senha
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
                        <InputError message={errors.password_confirmation} />
                    </div>

                    <button type="submit" className="nb-btn nb-btn-primary mt-2 w-full justify-center" tabIndex={5} disabled={processing}>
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