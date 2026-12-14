import { Head, Link, router } from '@inertiajs/react';
import { Award, Search, ShieldAlert, ShieldCheck, Trophy } from 'lucide-react';
import { type FormEvent, useState } from 'react';

interface VerifiedCertificate {
    tier: {
        is_podium: boolean;
        document_title: string;
        badge_label: string;
        badge_bg: string;
        accent_bg: string;
        statement: string;
    };
    candidateName: string;
    challengeTitle: string;
    challengeSlug: string;
    challengeTrack: string | null;
    submissionTitle: string;
    position: number | null;
    finalScore: string | null;
    evaluationsCount: number;
    issuedAt: string;
    verificationCode: string;
}

interface VerifyCertificateProps {
    queryCode: string;
    status: 'idle' | 'valid' | 'invalid';
    certificate: VerifiedCertificate | null;
}

export default function VerifyCertificate({ queryCode, status, certificate }: VerifyCertificateProps) {
    const [code, setCode] = useState(queryCode);

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const trimmed = code.trim();

        if (!trimmed) {
            return;
        }

        router.get(
            '/certificates/verify',
            { code: trimmed },
            { preserveState: false, preserveScroll: true },
        );
    }

    return (
        <div className="min-h-screen bg-[#f4efe6] text-neutral-950">
            <Head title="Validar Certificado — ScoreBench" />

            {/* Topbar pública */}
            <header className="border-b-2 border-black bg-[#fbf8f2]">
                <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3 md:px-6">
                    <Link href="/" className="flex items-center gap-2.5 font-black tracking-tight">
                        <span className="flex size-8 items-center justify-center rounded-md border-2 border-black bg-amber-300 shadow-[2px_2px_0_0_#000]">
                            <Trophy className="size-4" />
                        </span>
                        <span className="text-lg">ScoreBench</span>
                    </Link>

                    <span className="font-mono text-[11px] font-black tracking-widest uppercase opacity-70">
                        VALIDAÇÃO PÚBLICA
                    </span>
                </div>
            </header>

            <main className="mx-auto flex max-w-4xl flex-col gap-6 px-4 py-8 md:px-6 md:py-12">
                {/* Formulário de consulta */}
                <section className="nb-card overflow-hidden p-0">
                    <div className="flex items-center justify-between border-b-2 border-black bg-[#fbf8f2] px-5 py-2">
                        <span className="font-mono text-[11px] font-black tracking-widest uppercase opacity-75">
                            SCOREBENCH // AUTENTICIDADE
                        </span>
                        <span className="font-mono text-[11px] font-bold opacity-60">/certificates/verify</span>
                    </div>

                    <div className="flex flex-col gap-4 p-5 md:p-6">
                        <div className="space-y-1">
                            <h1 className="text-2xl font-black tracking-tight sm:text-3xl">
                                Verificar autenticidade de certificado
                            </h1>
                            <p className="text-sm opacity-75">
                                Informe o código impresso no rodapé do PDF (ex.:{' '}
                                <code className="nb-code text-xs">SB-2026-0001-F44CC0CD</code>) para confirmar a
                                emissão oficial
                            </p>
                        </div>

                        <form onSubmit={handleSubmit} className="flex flex-col gap-3 sm:flex-row">
                            <input
                                type="text"
                                value={code}
                                onChange={(e) => setCode(e.target.value)}
                                placeholder="SB-2026-0001-XXXXXXXX"
                                className="w-full flex-1 rounded-md border-2 border-black bg-white px-3.5 py-2.5 font-mono text-sm font-bold uppercase placeholder:font-normal placeholder:normal-case placeholder:opacity-50 focus:ring-2 focus:ring-amber-300 focus:outline-none"
                            />
                            <button type="submit" className="nb-btn nb-btn-primary shrink-0 justify-center px-5">
                                <Search className="size-4" />
                                Verificar código
                            </button>
                        </form>
                    </div>
                </section>

                {/* Resultado válido */}
                {status === 'valid' && certificate && (
                    <section className="nb-card overflow-hidden p-0">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-black bg-lime-300 px-5 py-3 text-neutral-950">
                            <div className="flex items-center gap-2 font-black uppercase">
                                <ShieldCheck className="size-5" />
                                <span className="text-sm tracking-wide">Certificado autêntico</span>
                            </div>
                            <span className="rounded border-2 border-black bg-white px-2.5 py-0.5 font-mono text-xs font-black">
                                {certificate.verificationCode}
                            </span>
                        </div>

                        <div className="flex flex-col gap-5 bg-white p-5 md:p-6">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <span
                                    className="nb-badge text-neutral-950"
                                    style={{ backgroundColor: certificate.tier.badge_bg }}
                                >
                                    <Award className="size-3.5" />
                                    {certificate.tier.badge_label}
                                </span>

                                <span className="font-mono text-xs font-bold opacity-70">
                                    EMITIDO EM {certificate.issuedAt}
                                </span>
                            </div>

                            <div className="space-y-1 border-b-2 border-black/15 pb-4">
                                <p className="font-mono text-[11px] font-bold tracking-wider uppercase opacity-60">
                                    Participante certificado
                                </p>
                                <h2 className="text-2xl font-black tracking-tight sm:text-3xl">
                                    {certificate.candidateName}
                                </h2>
                                <p className="text-sm opacity-80">
                                    {certificate.tier.statement}:{' '}
                                    <strong className="font-black text-neutral-950">
                                        {certificate.challengeTitle}
                                    </strong>
                                </p>
                            </div>

                            <div className="grid gap-3 sm:grid-cols-4">
                                <div className="rounded-md border-2 border-black bg-[#fbf8f2] p-3 sm:col-span-2">
                                    <p className="font-mono text-[10px] font-bold uppercase opacity-60">
                                        Projeto submetido
                                    </p>
                                    <p className="mt-1 text-sm font-black">{certificate.submissionTitle}</p>
                                </div>

                                <div className="rounded-md border-2 border-black bg-[#fbf8f2] p-3">
                                    <p className="font-mono text-[10px] font-bold uppercase opacity-60">Trilha</p>
                                    <p className="mt-1 text-sm font-black">
                                        {certificate.challengeTrack ?? 'Geral'}
                                    </p>
                                </div>

                                <div className="rounded-md border-2 border-black bg-[#fbf8f2] p-3">
                                    <p className="font-mono text-[10px] font-bold uppercase opacity-60">
                                        Nota final
                                    </p>
                                    <p className="mt-1 font-mono text-sm font-black">
                                        {certificate.finalScore ?? '—'}
                                        {certificate.position !== null ? ` (#${certificate.position})` : ''}
                                    </p>
                                </div>
                            </div>
                        </div>
                    </section>
                )}

                {/* Resultado inválido */}
                {status === 'invalid' && (
                    <section className="nb-card overflow-hidden p-0">
                        <div className="flex items-center gap-2 border-b-2 border-black bg-rose-300 px-5 py-3 text-neutral-950">
                            <ShieldAlert className="size-5" />
                            <span className="text-sm font-black tracking-wide uppercase">
                                Código não encontrado ou inválido
                            </span>
                        </div>
                        <div className="bg-white p-5 text-sm">
                            <p>
                                Não localizamos nenhum certificado oficial correspondente ao código{' '}
                                <code className="nb-code font-bold">{queryCode}</code>. Confira se não houve erro de
                                digitação ou se o desafio já foi oficialmente encerrado.
                            </p>
                        </div>
                    </section>
                )}
            </main>
        </div>
    );
}