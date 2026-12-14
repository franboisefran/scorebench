import TextLink from '@/components/text-link';
import AuthLayout from '@/layouts/auth-layout';
import { Head, useForm } from '@inertiajs/react';
import { LoaderCircle } from 'lucide-react';
import { type SubmitEventHandler } from 'react';

export default function VerifyEmail({ status }: { status?: string }) {
    const { post, processing } = useForm({});

    const submit: SubmitEventHandler<HTMLFormElement> = (e) => {
        e.preventDefault();
        post(route('verification.send'));
    };

    return (
        <AuthLayout
            title="Verificar e-mail"
            description="Confirme seu endereço de e-mail clicando no link que acabamos de enviar para a sua caixa de entrada"
        >
            <Head title="Verificação de e-mail" />

            {status === 'verification-link-sent' && (
                <div className="nb-card-muted border-2 border-[var(--nb-ink)] bg-lime-200 p-3 text-center text-sm font-bold text-neutral-950">
                    Um novo link de verificação foi enviado para o e-mail informado no cadastro
                </div>
            )}

            <form onSubmit={submit} className="flex flex-col gap-4 text-center">
                <button type="submit" className="nb-btn nb-btn-primary w-full justify-center" disabled={processing}>
                    {processing && <LoaderCircle className="size-4 animate-spin" />}
                    Reenviar e-mail de verificação
                </button>

                <TextLink href={route('logout')} method="post" className="mx-auto block text-sm font-extrabold">
                    Sair
                </TextLink>
            </form>
        </AuthLayout>
    );
}
