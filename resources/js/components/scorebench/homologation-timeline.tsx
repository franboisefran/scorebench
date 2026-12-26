import { formatDateTime } from '@/lib/scorebench';
import { type HomologationEventItem } from '@/types/scorebench';
import { History } from 'lucide-react';

interface HomologationTimelineProps {
    events: HomologationEventItem[];
    title?: string;
}

const CHANGE_FIELD_LABELS: Record<string, string> = {
    repository_url: 'Repositório Git',
    demo_url: 'Link de demonstração',
    tech_stack: 'Stack utilizada',
    notes: 'Observações',
    archive: 'Arquivo .zip',
};

function extractResubmissionChanges(metadata: Record<string, unknown> | null): string[] {
    if (!metadata || typeof metadata.resubmission_changes !== 'object' || metadata.resubmission_changes === null) {
        return [];
    }

    const changes = metadata.resubmission_changes as Record<string, unknown>;

    return Object.entries(changes).map(([field, detail]) => {
        const label = CHANGE_FIELD_LABELS[field] ?? field;
        if (detail && typeof detail === 'object' && 'to' in detail) {
            const toVal = (detail as { to?: unknown }).to;
            return `${label}: atualizado${typeof toVal === 'string' && toVal ? ` (${toVal})` : ''}`;
        }

        return `${label}: atualizado`;
    });
}

export function HomologationTimeline({ events, title = 'Histórico de homologação' }: HomologationTimelineProps) {
    if (events.length === 0) {
        return null;
    }

    return (
        <div className="flex flex-col gap-2">
            <div className="flex items-center gap-1.5 text-[11px] font-black uppercase opacity-75">
                <History className="size-3.5" />
                <span>{title}</span>
            </div>

            <ol className="flex flex-col gap-2 border-l-2 border-black/25 pl-3 dark:border-white/25">
                {events.map((event) => {
                    const changes = extractResubmissionChanges(event.metadata);

                    return (
                        <li
                            key={event.id}
                            className="rounded-sm border border-black/20 bg-white/80 p-2.5 text-xs dark:border-neutral-700 dark:bg-neutral-950/70"
                        >
                            <div className="flex flex-wrap items-center justify-between gap-1.5">
                                <span className="font-black">{event.action_label}</span>
                                {event.created_at && (
                                    <span className="font-mono text-[10px] font-bold opacity-65">{formatDateTime(event.created_at)}</span>
                                )}
                            </div>

                            {event.actor_name && <p className="mt-0.5 text-[11px] font-semibold opacity-70">Por: {event.actor_name}</p>}

                            {event.notes && <p className="mt-1.5 leading-relaxed whitespace-pre-wrap opacity-90">{event.notes}</p>}

                            {changes.length > 0 && (
                                <ul className="mt-1.5 list-disc space-y-0.5 pl-4 font-mono text-[11px] font-semibold opacity-80">
                                    {changes.map((line) => (
                                        <li key={line}>{line}</li>
                                    ))}
                                </ul>
                            )}
                        </li>
                    );
                })}
            </ol>
        </div>
    );
}
