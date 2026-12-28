import DeleteUser from '@/components/delete-user';
import HeadingSmall from '@/components/heading-small';
import InputError from '@/components/input-error';
import { ProfileDetailsForm } from '@/components/scorebench/profiles/profile-details-form';
import { Label } from '@/components/ui/label';
import AppLayout from '@/layouts/app-layout';
import SettingsLayout from '@/layouts/settings/layout';
import { type BreadcrumbItem, type SharedData } from '@/types';
import { type ProfileDetailsPayload } from '@/types/profile';
import { Transition } from '@headlessui/react';
import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { ArrowUpRight, LoaderCircle } from 'lucide-react';
import { type SubmitEventHandler } from 'react';

const breadcrumbs: BreadcrumbItem[] = [
    {
        title: 'Configurações do perfil',
        href: '/settings/profile',
    },
];

interface SettingsProfileProps {
    mustVerifyEmail: boolean;
    status?: string;
    profileDetails: ProfileDetailsPayload;
}

export default function Profile({ mustVerifyEmail, status, profileDetails }: SettingsProfileProps) {
    const { auth } = usePage<SharedData>().props;

    const { data, setData, patch, errors, processing, recentlySuccessful } = useForm({
        name: auth.user.name,
        email: auth.user.email,
    });

    const submit: SubmitEventHandler<HTMLFormElement> = (e) => {
        e.preventDefault();

        patch(route('profile.update'));
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Configurações do perfil" />

            <SettingsLayout>
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold opacity-75">Edite seus dados de acesso e como você aparece no ScoreBench em um só lugar</p>
                    <Link href="/profile" className="nb-btn nb-btn-secondary text-xs">
                        Ver meu perfil
                        <ArrowUpRight className="size-3.5" />
                    </Link>
                </div>

                <div className="nb-card space-y-6 p-6">
                    <HeadingSmall title="Informações da conta" description="Atualize seu nome e endereço de e-mail" />

                    <form onSubmit={submit} className="space-y-5">
                        <div className="grid gap-1.5">
                            <Label htmlFor="name" className="text-xs font-extrabold uppercase">
                                Nome completo <span className="text-rose-600">*</span>
                            </Label>

                            <input
                                id="name"
                                className="nb-input"
                                value={data.name}
                                onChange={(e) => setData('name', e.target.value)}
                                required
                                autoComplete="name"
                                placeholder="Seu nome completo"
                            />

                            <InputError message={errors.name} />
                        </div>

                        <div className="grid gap-1.5">
                            <Label htmlFor="email" className="text-xs font-extrabold uppercase">
                                Endereço de e-mail <span className="text-rose-600">*</span>
                            </Label>

                            <input
                                id="email"
                                type="email"
                                className="nb-input"
                                value={data.email}
                                onChange={(e) => setData('email', e.target.value)}
                                required
                                autoComplete="username"
                                placeholder="voce@exemplo.com"
                            />

                            <InputError message={errors.email} />
                        </div>

                        {mustVerifyEmail && auth.user.email_verified_at === null && (
                            <div className="nb-card-muted border-2 border-(--nb-ink) p-3 text-sm">
                                <p>
                                    Seu endereço de e-mail ainda não foi verificado{' '}
                                    <Link
                                        href={route('verification.send')}
                                        method="post"
                                        as="button"
                                        className="cursor-pointer font-extrabold underline"
                                    >
                                        Clique aqui para reenviar o e-mail de verificação
                                    </Link>
                                </p>

                                {status === 'verification-link-sent' && (
                                    <div className="mt-2 border-2 border-(--nb-ink) bg-lime-200 p-2 text-xs font-bold text-neutral-950">
                                        Um novo link de verificação foi enviado para o seu e-mail
                                    </div>
                                )}
                            </div>
                        )}

                        <div className="flex items-center gap-4">
                            <button type="submit" className="nb-btn nb-btn-primary" disabled={processing}>
                                {processing && <LoaderCircle className="size-4 animate-spin" />}
                                Salvar
                            </button>

                            <Transition
                                show={recentlySuccessful}
                                enter="transition ease-in-out"
                                enterFrom="opacity-0"
                                leave="transition ease-in-out"
                                leaveTo="opacity-0"
                            >
                                <p className="text-sm font-bold text-emerald-700 dark:text-emerald-400">Alterações salvas</p>
                            </Transition>
                        </div>
                    </form>
                </div>

                <ProfileDetailsForm userName={auth.user.name} profileDetails={profileDetails} status={status} />

                <DeleteUser />
            </SettingsLayout>
        </AppLayout>
    );
}
