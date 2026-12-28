import AppLogo from '@/components/app-logo';
import { AdminProfileSection, CandidateProfileSection, EvaluatorProfileSection } from '@/components/scorebench/profiles/profile-sections';
import { UserAvatar } from '@/components/scorebench/profiles/user-avatar';
import { RoleBadge } from '@/components/scorebench/status-badge';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem, type SharedData } from '@/types';
import { type UserProfileShowProps } from '@/types/profile';
import { Head, Link, usePage } from '@inertiajs/react';
import { ArrowLeft, Briefcase, Calendar, CheckCircle2, Code2, Globe, Lock, Mail, MapPin, Pencil, Sparkles, Users } from 'lucide-react';

function isSafeHttpUrl(value: string | null): value is string {
    return value !== null && /^https?:\/\//i.test(value);
}

function formatMemberSince(iso: string | null): string | null {
    if (!iso) {
        return null;
    }

    const parsed = new Date(iso);

    if (Number.isNaN(parsed.getTime())) {
        return null;
    }

    return new Intl.DateTimeFormat('pt-BR', {
        month: 'long',
        year: 'numeric',
    }).format(parsed);
}

export default function UserProfileShow({
    user,
    profile,
    viewer,
    admin_data: adminData,
    evaluator_data: evaluatorData,
    candidate_data: candidateData,
}: UserProfileShowProps) {
    const { auth } = usePage<{ auth: { user: SharedData['auth']['user'] | null } }>().props;
    const isAuthenticated = auth.user !== null;

    const showBackToUsers = auth.user?.role === 'admin' && !viewer.is_owner;

    const memberSinceLabel = formatMemberSince(user.member_since);

    const breadcrumbs: BreadcrumbItem[] = [
        ...(showBackToUsers
            ? [
                  {
                      title: 'Usuários',
                      href: '/users#contas-cadastradas',
                  },
              ]
            : []),
        {
            title: viewer.is_owner ? 'Meu perfil' : user.name,
            href: viewer.is_owner ? '/profile' : `/profiles/${user.id}`,
        },
    ];

    const socialLinks = [
        { label: 'GitHub', href: profile.github_url, icon: Code2 },
        { label: 'LinkedIn', href: profile.linkedin_url, icon: Briefcase },
        { label: 'Portfólio', href: profile.portfolio_url, icon: Globe },
    ].filter((item): item is { label: string; href: string; icon: typeof Code2 } => isSafeHttpUrl(item.href));

    const content = (
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 p-4 sm:p-6">
            {showBackToUsers && (
                <div>
                    <Link href="/users#contas-cadastradas" className="nb-btn nb-btn-secondary inline-flex px-3 py-1.5 text-xs">
                        <ArrowLeft className="size-3.5" />
                        Voltar para contas cadastradas
                    </Link>
                </div>
            )}

            <section className="nb-card overflow-hidden p-0">
                <div className="nb-topbar bg-[#fbf8f2] dark:bg-neutral-900">
                    <span className="font-mono text-[11px] font-black tracking-widest uppercase">
                        SCOREBENCH // {viewer.is_owner ? 'MEU PERFIL' : 'PERFIL'}
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase opacity-75">
                        {user.is_public ? (
                            <>
                                <Globe className="size-3" />
                                Perfil público
                            </>
                        ) : (
                            <>
                                <Lock className="size-3" />
                                Perfil restrito
                            </>
                        )}
                    </span>
                </div>

                <div className="flex flex-col gap-5 p-6 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                        <UserAvatar name={user.name} role={user.role} avatarUrl={user.avatar_url} size="xl" />

                        <div className="space-y-2.5">
                            <div className="flex flex-wrap items-center gap-2">
                                <h1 className="text-2xl leading-tight font-black">{user.name}</h1>
                                <RoleBadge role={user.role} label={user.role_label} />

                                {user.role === 'evaluator' && profile.is_available_for_review !== null && (
                                    <span
                                        className={`inline-flex items-center gap-1 rounded-sm border-2 border-black px-2 py-0.5 text-[10px] font-black uppercase ${
                                            profile.is_available_for_review ? 'bg-emerald-200 text-neutral-950' : 'bg-neutral-200 text-neutral-950'
                                        }`}
                                    >
                                        <CheckCircle2 className="size-3" />
                                        {profile.is_available_for_review ? 'Disponível para bancas' : 'Indisponível para bancas'}
                                    </span>
                                )}
                            </div>

                            {profile.headline && <p className="text-sm font-bold opacity-85">{profile.headline}</p>}

                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs opacity-75">
                                {profile.location && (
                                    <span className="inline-flex items-center gap-1">
                                        <MapPin className="size-3.5" />
                                        {profile.location}
                                    </span>
                                )}
                                {memberSinceLabel && (
                                    <span className="inline-flex items-center gap-1">
                                        <Calendar className="size-3.5" />
                                        No ScoreBench desde {memberSinceLabel}
                                    </span>
                                )}
                                {user.email && (
                                    <span className="inline-flex items-center gap-1">
                                        <Mail className="size-3.5" />
                                        {user.email}
                                    </span>
                                )}
                            </div>

                            {socialLinks.length > 0 && (
                                <div className="flex flex-wrap gap-2 pt-1">
                                    {socialLinks.map(({ label, href, icon: Icon }) => (
                                        <a
                                            key={label}
                                            href={href}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="nb-btn nb-btn-secondary px-3 py-1.5 text-xs"
                                        >
                                            <Icon className="size-3.5" />
                                            {label}
                                        </a>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                        {viewer.can_edit && (
                            <Link href={route('profile.edit')} className="nb-btn nb-btn-primary text-xs">
                                <Pencil className="size-3.5" />
                                Editar perfil
                            </Link>
                        )}
                        {viewer.can_manage_users && !viewer.is_owner && (
                            <Link href="/users" className="nb-btn nb-btn-secondary text-xs">
                                <Users className="size-3.5" />
                                Gerenciar usuários
                            </Link>
                        )}
                    </div>
                </div>
            </section>

            {(profile.bio || profile.skills.length > 0 || profile.specialties.length > 0) && (
                <section className="nb-card space-y-5 p-6">
                    {profile.bio && (
                        <div className="space-y-2">
                            <h2 className="text-sm font-black uppercase">Sobre</h2>
                            <p className="text-sm leading-relaxed whitespace-pre-line opacity-85">{profile.bio}</p>
                        </div>
                    )}

                    {profile.specialties.length > 0 && (
                        <div className="space-y-2">
                            <div className="flex items-center gap-1.5">
                                <Sparkles className="size-4" />
                                <h2 className="text-sm font-black uppercase">Especialidades de banca</h2>
                            </div>
                            <div className="flex flex-wrap gap-2">
                                {profile.specialties.map((item) => (
                                    <span
                                        key={item}
                                        className="rounded-sm border-2 border-black bg-sky-100 px-2.5 py-1 text-xs font-bold text-neutral-950 shadow-[2px_2px_0_0_#000]"
                                    >
                                        {item}
                                    </span>
                                ))}
                            </div>
                        </div>
                    )}

                    {profile.skills.length > 0 && (
                        <div className="space-y-2">
                            <h2 className="text-sm font-black uppercase">Skills e tecnologias</h2>
                            <div className="flex flex-wrap gap-2">
                                {profile.skills.map((item) => (
                                    <span
                                        key={item}
                                        className="rounded-sm border-2 border-black bg-amber-100 px-2.5 py-1 text-xs font-bold text-neutral-950 shadow-[2px_2px_0_0_#000]"
                                    >
                                        {item}
                                    </span>
                                ))}
                            </div>
                        </div>
                    )}
                </section>
            )}

            {adminData && <AdminProfileSection data={adminData} />}
            {evaluatorData && <EvaluatorProfileSection data={evaluatorData} />}
            {candidateData && <CandidateProfileSection data={candidateData} />}
        </div>
    );

    if (isAuthenticated) {
        return (
            <AppLayout breadcrumbs={breadcrumbs}>
                <Head title={`Perfil de ${user.name}`} />
                {content}
            </AppLayout>
        );
    }

    return (
        <div className="min-h-screen bg-[#fbf8f2] dark:bg-neutral-950">
            <Head title={`Perfil de ${user.name}`} />

            <header className="border-b-2 border-black bg-white dark:border-neutral-700 dark:bg-neutral-900">
                <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
                    <Link href="/" className="inline-flex items-center">
                        <AppLogo />
                    </Link>

                    <div className="flex items-center gap-2">
                        <Link href="/certificates/verify" className="nb-btn nb-btn-secondary text-xs">
                            Validar certificado
                        </Link>
                        <Link href={route('login')} className="nb-btn nb-btn-primary text-xs">
                            Entrar
                        </Link>
                    </div>
                </div>
            </header>

            <main className="py-4">{content}</main>
        </div>
    );
}
