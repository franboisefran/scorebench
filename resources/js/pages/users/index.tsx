import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import {
    PasswordRequirements,
    generateStrongPassword,
} from '@/components/scorebench/password-requirements';
import { RoleBadge } from '@/components/scorebench/status-badge';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem, type SharedData } from '@/types';
import { type UserRole } from '@/types/scorebench';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import { Check, Copy, KeyRound, LoaderCircle, UserPlus, Users } from 'lucide-react';
import { type SubmitEvent, useState } from 'react';

interface ManagedUserItem {
    id: number;
    name: string;
    email: string;
    role: UserRole;
    role_label: string;
    created_at: string | null;
}

interface RoleOption {
    value: UserRole;
    label: string;
}

interface UsersIndexProps {
    users: ManagedUserItem[];
    roleOptions: RoleOption[];
}

const breadcrumbs: BreadcrumbItem[] = [
    {
        title: 'Usuários',
        href: '/users',
    },
];

export default function UsersIndex({ users, roleOptions }: UsersIndexProps) {
    const { auth } = usePage<SharedData>().props;
    const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
    const [updatingUserId, setUpdatingUserId] = useState<number | null>(null);
    const [copiedPassword, setCopiedPassword] = useState(false);

    const { data, setData, post, processing, errors, reset } = useForm<{
        name: string;
        email: string;
        role: UserRole;
        password: string;
    }>({
        name: '',
        email: '',
        role: 'evaluator',
        password: '',
    });

    function handleCreateUser(event: SubmitEvent<HTMLFormElement>): void {
        event.preventDefault();
        post('/users', {
            preserveScroll: true,
            onSuccess: () => {
                reset('name', 'email', 'password');
                setCopiedPassword(false);
            },
        });
    }

    function handleGeneratePassword(): void {
        setData('password', generateStrongPassword(12));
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

    function handleRoleChange(userId: number, newRole: UserRole): void {
        setUpdatingUserId(userId);
        router.patch(
            `/users/${userId}/role`,
            { role: newRole },
            {
                preserveScroll: true,
                onFinish: () => setUpdatingUserId(null),
            },
        );
    }

    const filteredUsers = roleFilter === 'all' ? users : users.filter((user) => user.role === roleFilter);

    const counts = {
        total: users.length,
        evaluator: users.filter((u) => u.role === 'evaluator').length,
        candidate: users.filter((u) => u.role === 'candidate').length,
        admin: users.filter((u) => u.role === 'admin').length,
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Usuários" />

            <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-4 md:p-6">
                {/* Cabeçalho */}
                <div className="nb-card overflow-hidden p-0">
                    <div className="flex items-center justify-between border-b-2 border-black bg-[#fbf8f2] px-5 py-2 dark:border-neutral-700 dark:bg-neutral-900">
                        <span className="font-mono text-[11px] font-black tracking-widest uppercase opacity-75">
                            SCOREBENCH // GESTÃO DE ACESSOS
                        </span>
                        <span className="font-mono text-[11px] font-bold opacity-60">{counts.total} contas</span>
                    </div>

                    <div className="p-5">
                        <h1 className="text-2xl font-black tracking-tight sm:text-3xl">Usuários</h1>
                        <p className="mt-1 text-sm opacity-80">
                            Cadastre membros da banca avaliadora ou altere o perfil de acesso das contas existentes
                        </p>
                    </div>
                </div>

                {/* Resumo */}
                <div className="grid gap-4 sm:grid-cols-3">
                    <div className="nb-card overflow-hidden p-0">
                        <div className="border-b-2 border-black bg-sky-300 px-4 py-2 text-neutral-950">
                            <p className="text-[11px] font-black tracking-wider uppercase">Avaliadores</p>
                        </div>
                        <div className="flex items-baseline justify-between px-4 py-3">
                            <p className="font-mono text-3xl font-black">{counts.evaluator}</p>
                            <span className="text-xs font-semibold opacity-65">disponíveis para banca</span>
                        </div>
                    </div>

                    <div className="nb-card overflow-hidden p-0">
                        <div className="border-b-2 border-black bg-lime-300 px-4 py-2 text-neutral-950">
                            <p className="text-[11px] font-black tracking-wider uppercase">Candidatos</p>
                        </div>
                        <div className="flex items-baseline justify-between px-4 py-3">
                            <p className="font-mono text-3xl font-black">{counts.candidate}</p>
                            <span className="text-xs font-semibold opacity-65">participantes</span>
                        </div>
                    </div>

                    <div className="nb-card overflow-hidden p-0">
                        <div className="border-b-2 border-black bg-rose-300 px-4 py-2 text-neutral-950">
                            <p className="text-[11px] font-black tracking-wider uppercase">Administradores</p>
                        </div>
                        <div className="flex items-baseline justify-between px-4 py-3">
                            <p className="font-mono text-3xl font-black">{counts.admin}</p>
                            <span className="text-xs font-semibold opacity-65">gestão total</span>
                        </div>
                    </div>
                </div>

                <div className="grid gap-6 lg:grid-cols-12">
                    {/* Formulário de cadastro */}
                    <section className="nb-card flex flex-col gap-4 p-5 lg:col-span-5">
                        <div className="flex items-center gap-2">
                            <UserPlus className="size-4" />
                            <h2 className="text-base font-black uppercase">Novo usuário</h2>
                        </div>

                        <form onSubmit={handleCreateUser} className="flex flex-col gap-4">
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
                                <select
                                    id="role"
                                    className="nb-input"
                                    value={data.role}
                                    onChange={(e) => setData('role', e.target.value as UserRole)}
                                >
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
                                            className="inline-flex cursor-pointer items-center gap-1 rounded-sm border-2 border-black bg-sky-200 px-2 py-0.5 text-[11px] font-extrabold text-neutral-950 shadow-[1px_1px_0_0_#000] transition-transform hover:-translate-x-0.5 hover:-translate-y-0.5"
                                        >
                                            <KeyRound className="size-3" />
                                            Gerar
                                        </button>
                                        <button
                                            type="button"
                                            onClick={handleCopyPassword}
                                            disabled={data.password === ''}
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
                                    placeholder="Mínimo 8 caracteres"
                                    autoComplete="new-password"
                                    required
                                />
                                <PasswordRequirements password={data.password} />
                                <InputError message={errors.password} />
                            </div>

                            <button type="submit" disabled={processing} className="nb-btn nb-btn-primary mt-1">
                                {processing ? (
                                    <LoaderCircle className="size-4 animate-spin" />
                                ) : (
                                    <UserPlus className="size-4" />
                                )}
                                Cadastrar usuário
                            </button>
                        </form>
                    </section>

                    {/* Listagem de usuários */}
                    <section className="nb-card flex flex-col gap-4 p-5 lg:col-span-7">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="flex items-center gap-2">
                                <Users className="size-4" />
                                <h2 className="text-base font-black uppercase">Contas cadastradas</h2>
                            </div>

                            <div className="flex flex-wrap gap-1.5">
                                {[{ value: 'all' as const, label: 'Todos' }, ...roleOptions].map((tab) => (
                                    <button
                                        key={tab.value}
                                        type="button"
                                        onClick={() => setRoleFilter(tab.value)}
                                        className={`cursor-pointer rounded-md border-2 px-2.5 py-1 text-xs font-extrabold transition-all ${
                                            roleFilter === tab.value
                                                ? 'border-black bg-amber-300 text-neutral-950 shadow-[2px_2px_0_0_#000]'
                                                : 'border-black/25 bg-[#fbf8f2] hover:border-black dark:border-neutral-700 dark:bg-neutral-900'
                                        }`}
                                    >
                                        {tab.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {filteredUsers.length === 0 ? (
                            <div className="flex flex-col items-center justify-center gap-2 rounded-md border-2 border-dashed border-black/35 bg-[#fbf8f2] px-6 py-10 text-center dark:border-neutral-600 dark:bg-neutral-900/50">
                                <p className="text-sm font-extrabold">Nenhum usuário neste filtro</p>
                                <p className="text-xs opacity-70">
                                    Use o formulário ao lado para cadastrar um novo avaliador ou participante
                                </p>
                            </div>
                        ) : (
                            <div className="flex flex-col gap-3">
                                {filteredUsers.map((user) => {
                                    const isCurrentUser = user.id === auth.user?.id;

                                    return (
                                        <div
                                            key={user.id}
                                            className="nb-card-muted flex flex-col justify-between gap-3 p-3.5 sm:flex-row sm:items-center"
                                        >
                                            <div className="min-w-0">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <p className="truncate font-black">{user.name}</p>
                                                    <RoleBadge role={user.role} label={user.role_label} />
                                                    {isCurrentUser && (
                                                        <span className="font-mono text-[10px] font-bold uppercase opacity-60">
                                                            (você)
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="mt-0.5 truncate text-xs font-semibold opacity-75">
                                                    {user.email}
                                                </p>
                                            </div>

                                            <div className="shrink-0">
                                                <select
                                                    aria-label={`Perfil de ${user.name}`}
                                                    className="nb-input py-1.5 text-xs font-bold disabled:opacity-50"
                                                    value={user.role}
                                                    disabled={isCurrentUser || updatingUserId === user.id}
                                                    onChange={(e) =>
                                                        handleRoleChange(user.id, e.target.value as UserRole)
                                                    }
                                                >
                                                    {roleOptions.map((option) => (
                                                        <option key={option.value} value={option.value}>
                                                            {option.label}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </section>
                </div>
            </div>
        </AppLayout>
    );
}