import InputError from '@/components/input-error';
import { Label } from '@/components/ui/label';
import AuthLayout from '@/layouts/auth-layout';
import { Head, useForm } from '@inertiajs/react';
import { LoaderCircle } from 'lucide-react';
import { type SubmitEventHandler } from 'react';

export default function ConfirmPassword() {
    const { data, setData, post, processing, errors, reset } = useForm<Required<{ password: string }>>({
        password: '',
    });

    const submit: SubmitEventHandler<HTMLFormElement> = (e) => {
        e.preventDefault();
        post(route('password.confirm'), {
            onFinish: () => reset('password'),
        });
    };

    return (
        <AuthLayout title="Confirmar senha" description="Esta é uma área protegida. Confirme sua senha antes de continuar">
            <Head title="Confirmar senha" />

            <form className="flex flex-col gap-5" onSubmit={submit}>
                <div className="grid gap-1.5">
                    <Label htmlFor="password" className="text-xs font-extrabold uppercase">
                        Senha
                    </Label>
                    <input
                        id="password"
                        type="password"
                        name="password"
                        placeholder="Sua senha atual"
                        autoComplete="current-password"
                        value={data.password}
                        autoFocus
                        onChange={(e) => setData('password', e.target.value)}
                        className="nb-input"
                    />
                    <InputError message={errors.password} />
                </div>

                <button type="submit" className="nb-btn nb-btn-primary w-full justify-center" disabled={processing}>
                    {processing && <LoaderCircle className="size-4 animate-spin" />}
                    Confirmar senha
                </button>
            </form>
        </AuthLayout>
    );
}