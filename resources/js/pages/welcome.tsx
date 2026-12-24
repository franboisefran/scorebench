import { FormulaPill } from '@/components/scorebench/formula-pill';
import { ChallengeStatusBadge, RoleBadge } from '@/components/scorebench/status-badge';
import { type SharedData } from '@/types';
import { Head, Link, usePage } from '@inertiajs/react';
import { AlertTriangle, ArrowRight, Award, ClipboardCheck, EyeOff, FileCheck2, Scale, ShieldCheck, Sigma, Trophy, Users } from 'lucide-react';

const WORKFLOW_STEPS = [
    {
        number: '01',
        title: 'Critérios, fórmula e banca',
        description:
            'Defina critérios com ordem de desempate, fórmula validada sem eval(), nota de corte e convide avaliadores internos ou externos antes de publicar',
        icon: Sigma,
    },
    {
        number: '02',
        title: 'Entregas e homologação',
        description:
            'Candidatos enviam repositório Git ou arquivo .zip dentro do prazo; a coordenação homologa ou indefere cada entrega com relatório oficial em PDF',
        icon: FileCheck2,
    },
    {
        number: '03',
        title: 'Avaliação cega e divergência',
        description:
            'Distribuição equilibrada pela banca com opção de Blind Review (identidade mascarada) e alerta automático quando houver grande dispersão nas notas',
        icon: EyeOff,
    },
    {
        number: '04',
        title: 'Ranking, PDF/CSV e certificados',
        description:
            'Classificação determinística no servidor, exportação em PDF e CSV e emissão de certificados de premiação ou participação com código verificável',
        icon: Award,
    },
];

export default function Welcome() {
    const { auth } = usePage<SharedData>().props;
    const isAuthenticated = Boolean(auth.user);

    return (
        <>
            <Head title="ScoreBench — Avaliação Técnica Determinística" />

            <div className="nb-paper-grid min-h-screen text-(--nb-ink)">
                {/* Navegação superior */}
                <header className="border-b-2 border-black bg-[#faf7f0] dark:border-neutral-700 dark:bg-neutral-950">
                    <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 md:px-6">
                        <Link href="/" className="inline-flex items-center gap-2.5">
                            <span className="flex size-8 items-center justify-center rounded-md border-2 border-black bg-amber-300 text-neutral-950 shadow-[2px_2px_0_0_#000]">
                                <Trophy className="size-4" />
                            </span>
                            <span className="text-lg font-black tracking-tight">ScoreBench</span>
                        </Link>

                        <nav className="flex flex-wrap items-center gap-2.5">
                            <Link
                                href="/certificates/verify"
                                className="inline-flex items-center gap-1.5 px-2 py-1 text-xs font-extrabold uppercase opacity-75 transition-opacity hover:opacity-100"
                            >
                                <ShieldCheck className="size-3.5" />
                                Validar certificado
                            </Link>

                            {isAuthenticated ? (
                                <>
                                    <Link href="/challenges" className="nb-btn nb-btn-secondary text-xs">
                                        Desafios
                                    </Link>
                                    <Link href="/dashboard" className="nb-btn nb-btn-primary text-xs">
                                        Dashboard
                                        <ArrowRight className="size-3.5" />
                                    </Link>
                                </>
                            ) : (
                                <>
                                    <Link href="/login" className="nb-btn nb-btn-secondary text-xs">
                                        Entrar
                                    </Link>
                                    <Link href="/register" className="nb-btn nb-btn-primary text-xs">
                                        Criar conta
                                        <ArrowRight className="size-3.5" />
                                    </Link>
                                </>
                            )}
                        </nav>
                    </div>
                </header>

                <main className="mx-auto flex w-full max-w-6xl flex-col gap-12 px-4 py-10 md:px-6 md:py-14">
                    {/* Hero */}
                    <section className="grid items-start gap-8 lg:grid-cols-12">
                        <div className="flex flex-col gap-5 lg:col-span-7">
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="nb-badge bg-amber-300">Avaliação técnica auditável</span>
                                <span className="nb-badge bg-sky-200">
                                    <EyeOff className="size-3" />
                                    Blind review
                                </span>
                            </div>

                            <h1 className="text-4xl leading-[1.08] font-black tracking-tight sm:text-5xl">
                                Avalie desafios técnicos com regras explícitas e ranking determinístico
                            </h1>

                            <p className="max-w-2xl text-base leading-relaxed opacity-85">
                                O ScoreBench conduz todo o ciclo de um desafio técnico: formação de banca por convite, homologação de submissões,
                                avaliação cega com alerta de divergência, classificação reproduzível e certificados com verificação pública
                            </p>

                            <div className="flex flex-wrap items-center gap-3 pt-2">
                                {isAuthenticated ? (
                                    <>
                                        <Link href="/dashboard" className="nb-btn nb-btn-primary">
                                            Ir para o Dashboard
                                            <ArrowRight className="size-4" />
                                        </Link>
                                        <Link href="/challenges" className="nb-btn nb-btn-secondary">
                                            Explorar desafios
                                        </Link>
                                    </>
                                ) : (
                                    <>
                                        <Link href="/register" className="nb-btn nb-btn-primary">
                                            Começar agora
                                            <ArrowRight className="size-4" />
                                        </Link>
                                        <Link href="/login" className="nb-btn nb-btn-secondary">
                                            Já tenho conta
                                        </Link>
                                    </>
                                )}
                            </div>
                        </div>

                        {/* Painel técnico ilustrativo do motor de regras */}
                        <aside className="nb-card overflow-hidden p-0 lg:col-span-5">
                            <div className="nb-topbar">
                                <span className="font-mono text-[11px] font-black tracking-widest uppercase opacity-75">
                                    SCOREBENCH // MOTOR DE REGRAS
                                </span>
                                <span className="font-mono text-[11px] font-bold opacity-60">FormulaEngine</span>
                            </div>

                            <div className="flex flex-col gap-4 p-5">
                                <div className="flex flex-col gap-2">
                                    <p className="text-xs font-extrabold uppercase opacity-75">Ciclo de vida do desafio</p>
                                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                        <div className="flex items-center gap-2 rounded-sm border border-black/20 bg-[#faf7f0] px-2.5 py-2 dark:border-neutral-700 dark:bg-neutral-900">
                                            <span className="font-mono text-[11px] font-black opacity-50">01</span>
                                            <ChallengeStatusBadge status="draft" label="Rascunho" />
                                        </div>
                                        <div className="flex items-center gap-2 rounded-sm border border-black/20 bg-[#faf7f0] px-2.5 py-2 dark:border-neutral-700 dark:bg-neutral-900">
                                            <span className="font-mono text-[11px] font-black opacity-50">02</span>
                                            <ChallengeStatusBadge status="open" label="Aberto" />
                                        </div>
                                        <div className="flex items-center gap-2 rounded-sm border border-black/20 bg-[#faf7f0] px-2.5 py-2 dark:border-neutral-700 dark:bg-neutral-900">
                                            <span className="font-mono text-[11px] font-black opacity-50">03</span>
                                            <ChallengeStatusBadge status="evaluating" label="Em avaliação" />
                                        </div>
                                        <div className="flex items-center gap-2 rounded-sm border border-black/20 bg-[#faf7f0] px-2.5 py-2 dark:border-neutral-700 dark:bg-neutral-900">
                                            <span className="font-mono text-[11px] font-black opacity-50">04</span>
                                            <ChallengeStatusBadge status="closed" label="Encerrado" />
                                        </div>
                                    </div>
                                </div>

                                <div className="nb-card-muted flex flex-col gap-2 p-4">
                                    <p className="text-xs font-extrabold uppercase opacity-75">Fórmula validada no servidor</p>
                                    <FormulaPill formula="(arquitetura * 0.6) + (codigo * 0.4)" />
                                    <p className="text-xs leading-relaxed opacity-75">
                                        Parser próprio sem <code>eval()</code>, com checagem de variáveis, faixas de pontuação e proteção contra
                                        divisão por zero
                                    </p>
                                </div>

                                <div className="grid gap-3 sm:grid-cols-2">
                                    <div className="nb-card-muted flex flex-col gap-1 p-3">
                                        <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase opacity-75">
                                            <Scale className="size-3.5" />
                                            Desempate fixo
                                        </span>
                                        <p className="font-mono text-[11px] font-bold">Nota → Critérios → Envio</p>
                                    </div>

                                    <div className="nb-card-muted flex flex-col gap-1 p-3">
                                        <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase opacity-75">
                                            <AlertTriangle className="size-3.5" />
                                            Integridade
                                        </span>
                                        <p className="font-mono text-[11px] font-bold">Corte + Δ Divergência</p>
                                    </div>
                                </div>
                            </div>
                        </aside>
                    </section>

                    {/* Fluxo em 4 etapas */}
                    <section className="flex flex-col gap-5">
                        <div className="flex flex-col gap-1">
                            <p className="font-mono text-xs font-extrabold tracking-widest uppercase opacity-65">Como funciona</p>
                            <h2 className="text-2xl font-black tracking-tight sm:text-3xl">Do rascunho ao certificado verificado</h2>
                        </div>

                        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                            {WORKFLOW_STEPS.map((step) => {
                                const Icon = step.icon;

                                return (
                                    <article key={step.number} className="nb-card overflow-hidden p-0">
                                        <div className="nb-topbar px-4 py-2">
                                            <span className="font-mono text-xs font-black">ETAPA {step.number}</span>
                                            <Icon className="size-4 opacity-75" />
                                        </div>
                                        <div className="flex flex-col gap-2 p-5">
                                            <h3 className="text-base font-black">{step.title}</h3>
                                            <p className="text-sm leading-relaxed opacity-80">{step.description}</p>
                                        </div>
                                    </article>
                                );
                            })}
                        </div>
                    </section>

                    {/* Perfis de acesso */}
                    <section className="flex flex-col gap-5">
                        <div className="flex flex-col gap-1">
                            <p className="font-mono text-xs font-extrabold tracking-widest uppercase opacity-65">Controle de acesso</p>
                            <h2 className="text-2xl font-black tracking-tight sm:text-3xl">Permissões separadas por perfil</h2>
                        </div>

                        <div className="grid gap-5 md:grid-cols-3">
                            <article className="nb-card flex flex-col gap-3 p-5">
                                <div className="flex items-center justify-between">
                                    <RoleBadge role="admin" label="Administrador" />
                                    <ShieldCheck className="size-5 opacity-75" />
                                </div>
                                <p className="text-sm leading-relaxed opacity-80">
                                    Configura desafios, convida a banca, homologa entregas, acompanha alertas de divergência, exporta relatórios e
                                    encerra o ciclo
                                </p>
                            </article>

                            <article className="nb-card flex flex-col gap-3 p-5">
                                <div className="flex items-center justify-between">
                                    <RoleBadge role="evaluator" label="Avaliador" />
                                    <ClipboardCheck className="size-5 opacity-75" />
                                </div>
                                <p className="text-sm leading-relaxed opacity-80">
                                    Aceita convites de banca, acessa apenas as submissões alocadas (com identidade oculta em Blind Review) e registra
                                    notas e pareceres
                                </p>
                            </article>

                            <article className="nb-card flex flex-col gap-3 p-5">
                                <div className="flex items-center justify-between">
                                    <RoleBadge role="candidate" label="Candidato" />
                                    <Users className="size-5 opacity-75" />
                                </div>
                                <p className="text-sm leading-relaxed opacity-80">
                                    Explora desafios abertos, envia sua entrega em Git ou .zip, acompanha a homologação, consulta o ranking final e
                                    emite o certificado em PDF
                                </p>
                            </article>
                        </div>
                    </section>
                </main>

                <footer className="border-t-2 border-black bg-[#faf7f0] dark:border-neutral-700 dark:bg-neutral-950">
                    <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-5 text-xs font-bold md:px-6">
                        <span>ScoreBench • Avaliação técnica com regras auditáveis</span>
                        <div className="flex flex-wrap items-center gap-4">
                            <Link href="/certificates/verify" className="underline opacity-80 hover:opacity-100">
                                Validar certificado
                            </Link>
                            <span className="font-mono opacity-65">Laravel • Inertia • React • PostgreSQL</span>
                        </div>
                    </div>
                </footer>
            </div>
        </>
    );
}
