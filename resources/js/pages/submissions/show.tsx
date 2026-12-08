import { ChallengeStatusBadge } from '@/components/scorebench/status-badge';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { type SubmissionDetail } from '@/types/scorebench';
import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, Calendar, ExternalLink, FileText, Trophy, User } from 'lucide-react';

interface SubmissionShowProps {
    submission: SubmissionDetail;
}

function formatDateTime(iso: string): string {
    return new Intl.DateTimeFormat('pt-BR', {
        dateStyle: 'short',
        timeStyle: 'short',
    }).format(new Date(iso));
}

export default function SubmissionsShow({ submission }: SubmissionShowProps) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Desafios', href: '/challenges' },
        { title: submission.challenge.title, href: `/challenges/${submission.challenge.slug}` },
        { title: submission.title, href: `/submissions/${submission.id}` },
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={submission.title} />

            <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 p-4 md:p-6">
                <div className="nb-card flex flex-col gap-4 p-5">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                        <div className="flex flex-col gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="nb-badge bg-sky-300">Submissão #{submission.id}</span>
                                <ChallengeStatusBadge
                                    status={submission.challenge.status}
                                    label={submission.challenge.status_label}
                                />
                            </div>
                            <h1 className="text-2xl font-black tracking-tight sm:text-3xl">{submission.title}</h1>
                        </div>

                        <Link href={`/challenges/${submission.challenge.slug}`} className="nb-btn nb-btn-secondary">
                            <ArrowLeft className="size-4" />
                            Voltar ao desafio
                        </Link>
                    </div>

                    <div className="grid gap-3 pt-1 sm:grid-cols-3">
                        <div className="nb-card-muted flex items-center gap-2.5 p-3">
                            <Trophy className="size-4 shrink-0" />
                            <div className="min-w-0">
                                <p className="text-[11px] font-extrabold uppercase opacity-70">Desafio</p>
                                <p className="truncate text-sm font-bold">{submission.challenge.title}</p>
                            </div>
                        </div>

                        <div className="nb-card-muted flex items-center gap-2.5 p-3">
                            <User className="size-4 shrink-0" />
                            <div className="min-w-0">
                                <p className="text-[11px] font-extrabold uppercase opacity-70">Candidato</p>
                                <p className="truncate text-sm font-bold">{submission.candidate.name}</p>
                                <p className="truncate text-xs opacity-75">{submission.candidate.email}</p>
                            </div>
                        </div>

                        <div className="nb-card-muted flex items-center gap-2.5 p-3">
                            <Calendar className="size-4 shrink-0" />
                            <div className="min-w-0">
                                <p className="text-[11px] font-extrabold uppercase opacity-70">Enviada em</p>
                                <p className="text-sm font-bold">{formatDateTime(submission.submitted_at)}</p>
                            </div>
                        </div>
                    </div>
                </div>

                <section className="nb-card flex flex-col gap-4 p-5">
                    <div className="flex items-center gap-2">
                        <FileText className="size-4" />
                        <h2 className="text-base font-black uppercase">Conteúdo da entrega</h2>
                    </div>

                    <div className="flex flex-col gap-1.5">
                        <p className="text-xs font-extrabold uppercase opacity-70">Repositório</p>
                        {submission.repository_url ? (
                            <a
                                href={submission.repository_url}
                                target="_blank"
                                rel="noreferrer"
                                className="nb-code w-fit gap-2 underline hover:bg-yellow-300 hover:text-black"
                            >
                                <ExternalLink className="size-3.5 shrink-0" />
                                {submission.repository_url}
                            </a>
                        ) : (
                            <p className="text-sm opacity-75">Nenhum link de repositório informado</p>
                        )}
                    </div>

                    <div className="flex flex-col gap-1.5">
                        <p className="text-xs font-extrabold uppercase opacity-70">Observações do candidato</p>
                        {submission.notes ? (
                            <div className="nb-card-muted whitespace-pre-wrap p-4 text-sm leading-relaxed">
                                {submission.notes}
                            </div>
                        ) : (
                            <p className="text-sm opacity-75">Nenhuma observação adicional registrada</p>
                        )}
                    </div>
                </section>
            </div>
        </AppLayout>
    );
}