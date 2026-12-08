import { FormulaPill } from '@/components/scorebench/formula-pill';
import { ChallengeStatusBadge, RoleBadge } from '@/components/scorebench/status-badge';
import { type SharedData } from '@/types';
import { Head, Link, usePage } from '@inertiajs/react';
import {
    ArrowRight,
    ClipboardCheck,
    FileCode2,
    Scale,
    ShieldCheck,
    Shuffle,
    Sigma,
    Trophy,
    Users,
} from 'lucide-react';

const WORKFLOW_STEPS = [
    {
        number: '01',
        title: 'Critérios e fórmula',
        description:
            'Configure faixas mínimas e máximas por critério, ordem de prioridade e uma fórmula aritmética validada antes de publicar',
        icon: Sigma,
        accent: 'bg-yellow-300',
    },
    {
        number: '02',
        title: 'Envio controlado',
        description:
            'Candidatos enviam uma única submissão por desafio aberto, com link de repositório e observações técnicas',
        icon: FileCode2,
        accent: 'bg-lime-300',
    },
    {
        number: '03',
        title: 'Alocação balanceada',
        description:
            'Distribuição automática de avaliadores da banca por submissão, mantendo a carga equilibrada e evitando duplicidades',
        icon: Shuffle,
        accent: 'bg-sky-300',
    },
    {
        number: '04',
        title: 'Ranking determinístico',
        description:
            'Cálculo no servidor com desempate reproduzível pela média dos critérios prioritários e data de envio',
        icon: Scale,
        accent: 'bg-violet-300',
    },
];

export default function Welcome() {
    const { auth } = usePage<SharedData>().props;
    const isAuthenticated = Boolean(auth.user);

    return (
        <>
            <Head title="ScoreBench — Avaliação Técnica Determinística" />

            <div className="min-h-screen bg-[var(--nb-surface-muted)] text-[var(--nb-ink)]">
                {/* Navegação superior */}
                <header className="border-b-2 border-[var(--nb-ink)] bg-[var(--nb-surface)]">
                    <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-4 md:px-6">
                        <Link href="/" className="inline-flex items-center gap-2.5">
                            <span className="nb-badge bg-yellow-300 p-1.5">
                                <Trophy className="size-4" />
                            </span>
                            <span className="text-lg font-black tracking-tight">ScoreBench</span>
                        </Link>

                        <nav className="flex flex-wrap items-center gap-2.5">
                            {isAuthenticated ? (
                                <>
                                    <Link href="/challenges" className="nb-btn nb-btn-secondary">
                                        Desafios
                                    </Link>
                                    <Link href="/dashboard" className="nb-btn nb-btn-primary">
                                        Dashboard
                                        <ArrowRight className="size-4" />
                                    </Link>
                                </>
                            ) : (
                                <>
                                    <Link href="/login" className="nb-btn nb-btn-secondary">
                                        Entrar
                                    </Link>
                                    <Link href="/register" className="nb-btn nb-btn-primary">
                                        Criar conta
                                        <ArrowRight className="size-4" />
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
                                <span className="nb-badge bg-yellow-300">Plataforma de Avaliação Técnica</span>
                                <span className="nb-badge bg-sky-300">Cálculo auditável</span>
                            </div>

                            <h1 className="text-4xl leading-[1.08] font-black tracking-tight sm:text-5xl">
                                Avalie desafios técnicos com regras explícitas e ranking determinístico
                            </h1>

                            <p className="max-w-2xl text-base leading-relaxed opacity-85">
                                O ScoreBench organiza todo o ciclo de avaliação: definição de critérios e fórmulas
                                personalizadas, recebimento de submissões, distribuição justa da banca e classificação
                                final sem ambiguidade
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
                        <aside className="nb-card flex flex-col gap-5 p-5 lg:col-span-5">
                            <div className="flex items-center justify-between gap-2 border-b-2 border-dashed border-current/25 pb-3">
                                <span className="text-xs font-black tracking-wider uppercase">Motor de Regras</span>
                                <span className="nb-code text-xs">FormulaEngine</span>
                            </div>

                            <div className="flex flex-col gap-2">
                                <p className="text-xs font-extrabold uppercase opacity-75">Ciclo de vida do desafio</p>
                                <div className="flex flex-wrap items-center gap-2">
                                    <ChallengeStatusBadge status="draft" label="Rascunho" />
                                    <span className="font-black">→</span>
                                    <ChallengeStatusBadge status="open" label="Aberto" />
                                    <span className="font-black">→</span>
                                    <ChallengeStatusBadge status="evaluating" label="Em avaliação" />
                                    <span className="font-black">→</span>
                                    <ChallengeStatusBadge status="closed" label="Encerrado" />
                                </div>
                            </div>

                            <div className="nb-card-muted flex flex-col gap-2 p-4">
                                <p className="text-xs font-extrabold uppercase opacity-75">
                                    Sintaxe de fórmula validada
                                </p>
                                <FormulaPill formula="(architecture * 0.6) + (code * 0.4)" />
                                <p className="text-xs leading-relaxed opacity-75">
                                    Avaliada por parser próprio sem <code>eval()</code>, com checagem de variáveis,
                                    faixas de nota e divisão por zero
                                </p>
                            </div>

                            <div className="nb-card-muted flex flex-col gap-1.5 p-4">
                                <p className="text-xs font-extrabold uppercase opacity-75">
                                    Critério de desempate no ranking
                                </p>
                                <p className="font-mono text-xs font-bold">
                                    1. Nota final → 2. Critérios por prioridade → 3. Data de envio
                                </p>
                            </div>
                        </aside>
                    </section>

                    {/* Fluxo em 4 etapas */}
                    <section className="flex flex-col gap-5">
                        <div className="flex flex-col gap-1">
                            <p className="text-xs font-extrabold tracking-widest uppercase opacity-70">Como funciona</p>
                            <h2 className="text-2xl font-black tracking-tight sm:text-3xl">
                                Do cadastro do desafio ao ranking final
                            </h2>
                        </div>

                        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                            {WORKFLOW_STEPS.map((step) => {
                                const Icon = step.icon;

                                return (
                                    <article key={step.number} className="nb-card flex flex-col gap-3 p-5">
                                        <div className="flex items-center justify-between gap-2">
                                            <span className={`nb-badge ${step.accent}`}>
                                                <Icon className="size-3.5" />
                                                Etapa {step.number}
                                            </span>
                                        </div>
                                        <h3 className="text-lg font-black">{step.title}</h3>
                                        <p className="text-sm leading-relaxed opacity-80">{step.description}</p>
                                    </article>
                                );
                            })}
                        </div>
                    </section>

                    {/* Perfis de acesso */}
                    <section className="flex flex-col gap-5">
                        <div className="flex flex-col gap-1">
                            <p className="text-xs font-extrabold tracking-widest uppercase opacity-70">
                                Controle de acesso
                            </p>
                            <h2 className="text-2xl font-black tracking-tight sm:text-3xl">
                                Permissões separadas por perfil
                            </h2>
                        </div>

                        <div className="grid gap-5 md:grid-cols-3">
                            <article className="nb-card flex flex-col gap-3 p-5">
                                <div className="flex items-center justify-between">
                                    <RoleBadge role="admin" label="Administrador" />
                                    <ShieldCheck className="size-5" />
                                </div>
                                <p className="text-sm leading-relaxed opacity-80">
                                    Cria desafios, define critérios e fórmulas, vincula avaliadores, controla transições
                                    de status e dispara a alocação da banca
                                </p>
                            </article>

                            <article className="nb-card flex flex-col gap-3 p-5">
                                <div className="flex items-center justify-between">
                                    <RoleBadge role="evaluator" label="Avaliador" />
                                    <ClipboardCheck className="size-5" />
                                </div>
                                <p className="text-sm leading-relaxed opacity-80">
                                    Acessa apenas a própria fila de submissões alocadas, lança notas por critério com
                                    comentários e acompanha os desafios da banca
                                </p>
                            </article>

                            <article className="nb-card flex flex-col gap-3 p-5">
                                <div className="flex items-center justify-between">
                                    <RoleBadge role="candidate" label="Candidato" />
                                    <Users className="size-5" />
                                </div>
                                <p className="text-sm leading-relaxed opacity-80">
                                    Visualiza desafios públicos, envia uma submissão enquanto o prazo estiver aberto e
                                    consulta o ranking quando o desafio é encerrado
                                </p>
                            </article>
                        </div>
                    </section>
                </main>

                <footer className="border-t-2 border-[var(--nb-ink)] bg-[var(--nb-surface)]">
                    <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-5 text-xs font-bold md:px-6">
                        <span>ScoreBench • Avaliação técnica com regras auditáveis</span>
                        <span className="opacity-70">Laravel • Inertia • React • PostgreSQL</span>
                    </div>
                </footer>
            </div>
        </>
    );
}