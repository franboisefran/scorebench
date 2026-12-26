import { formatDateTime } from '@/lib/scorebench';
import { type ChallengeAmendmentItem } from '@/types/scorebench';
import { ArrowRight, Megaphone } from 'lucide-react';

interface ChallengeAmendmentsPanelProps {
    amendments: ChallengeAmendmentItem[];
}

function padAmendmentNumber(num: number): string {
    return String(num).padStart(2, '0');
}

export function ChallengeAmendmentsBanner({ amendments }: ChallengeAmendmentsPanelProps) {
    if (amendments.length === 0) {
        return null;
    }

    const latest = amendments[0];
    const changedLabels = latest.changes.map((item) => item.label).join(', ');

    return (
        <div className="nb-card flex flex-wrap items-center justify-between gap-3 bg-amber-100 px-4 py-3 text-xs text-neutral-950">
            <div className="flex min-w-0 items-start gap-2.5">
                <Megaphone className="mt-0.5 size-4 shrink-0" />
                <div className="min-w-0 space-y-0.5">
                    <p className="font-black uppercase">
                        Retificação nº {padAmendmentNumber(latest.number)} publicada
                        {latest.created_at ? ` em ${formatDateTime(latest.created_at)}` : ''}
                        {amendments.length > 1 ? ` (${amendments.length} retificações no total)` : ''}
                    </p>
                    <p className="font-semibold opacity-85">
                        {changedLabels ? `${changedLabels} — ` : ''}
                        {latest.reason}
                    </p>
                </div>
            </div>

            <a href="#retificacoes" className="nb-btn nb-btn-secondary shrink-0 px-2.5 py-1 text-[11px]">
                Ver histórico
            </a>
        </div>
    );
}

export function ChallengeAmendmentsPanel({ amendments }: ChallengeAmendmentsPanelProps) {
    if (amendments.length === 0) {
        return null;
    }

    return (
        <section id="retificacoes" className="nb-card flex scroll-mt-4 flex-col gap-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                        <Megaphone className="size-4" />
                        <h2 className="text-base font-black uppercase">Retificações do edital</h2>
                    </div>
                    <p className="text-xs opacity-75">Registro público e imutável de todas as alterações após a abertura do desafio</p>
                </div>
                <span className="nb-badge bg-amber-200 text-neutral-950">
                    {amendments.length} {amendments.length === 1 ? 'retificação' : 'retificações'}
                </span>
            </div>

            <ol className="flex flex-col gap-3">
                {amendments.map((amendment) => (
                    <li key={amendment.id} className="nb-card-muted flex flex-col gap-2.5 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="nb-badge bg-amber-300 text-neutral-950">Retificação nº {padAmendmentNumber(amendment.number)}</span>
                            <span className="font-mono text-[11px] font-bold opacity-70">
                                {amendment.created_at ? formatDateTime(amendment.created_at) : ''}
                                {amendment.author_name ? ` • por ${amendment.author_name}` : ''}
                            </span>
                        </div>

                        <p className="text-xs leading-relaxed font-bold">{amendment.reason}</p>

                        {amendment.changes.length > 0 && (
                            <ul className="flex flex-col gap-1.5 border-t border-black/15 pt-2.5 text-xs dark:border-white/15">
                                {amendment.changes.map((change, idx) => (
                                    <li key={`${amendment.id}-${change.field}-${idx}`} className="flex flex-wrap items-center gap-1.5">
                                        <span className="font-black uppercase">{change.label}:</span>
                                        <span className="rounded-xs bg-rose-100 px-1.5 py-0.5 font-mono text-[11px] text-rose-900 line-through">
                                            {change.from ?? 'Não definido'}
                                        </span>
                                        <ArrowRight className="size-3 shrink-0 opacity-65" />
                                        <span className="rounded-xs bg-emerald-100 px-1.5 py-0.5 font-mono text-[11px] font-bold text-emerald-950">
                                            {change.to ?? 'Removido'}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </li>
                ))}
            </ol>
        </section>
    );
}
