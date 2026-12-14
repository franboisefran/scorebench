import InputError from '@/components/input-error';
import TextLink from '@/components/text-link';
import { Label } from '@/components/ui/label';
import AuthLayout from '@/layouts/auth-layout';
import { Head, useForm } from '@inertiajs/react';
import { LoaderCircle } from 'lucide-react';
import { type SubmitEventHandler } from 'react';

export default function ForgotPassword({ status }: { status?: string }) {
    const { data, setData, post, processing, errors } = useForm<Required<{ email: string }>>({
        email: '',
    });

    const submit: SubmitEventHandler<HTMLFormElement> = (e) => {
        e.preventDefault();
        post(route('password.email'));
    };

    return (
        <AuthLayout title="Recuperar senha" description="Informe seu e-mail para receber o link de redefinição de senha">
            <Head title="Recuperar senha" />

            {status && (
                <div className="nb-card-muted border-2 border-[var(--nb-ink)] bg-lime-200 p-3 text-center text-sm font-bold text-neutral-950">
                    {status}
                </div>
            )}

            <form className="flex flex-col gap-5" onSubmit={submit}>
                <div className="grid gap-1.5">
                    <Label htmlFor="email" className="text-xs font-extrabold uppercase">
                        E-mail
                    </Label>
                    <input
                        id="email"
                        type="email"
                        name="email"
                        autoComplete="off"
                        value={data.email}
                        autoFocus
                        onChange={(e) => setData('email', e.target.value)}
                        placeholder="voce@exemplo.com"
                        className="nb-input"
                    />
                    <InputError message={errors.email} />
                </div>

                <button type="submit" className="nb-btn nb-btn-primary w-full justify-center" disabled={processing}>
                    {processing && <LoaderCircle className="size-4 animate-spin" />}
                    Enviar link de redefinição
                </button>

                <div className="text-center text-sm opacity-85">
                    Lembrou da senha?{' '}
                    <TextLink href={route('login')} className="font-extrabold">
                        Voltar para o login
                    </TextLink>
                </div>
            </form>
        </AuthLayout>
    );
}
