import { formatDateTime } from '@/lib/scorebench';
import { type AssignmentDetail } from '@/types/scorebench';
import { CheckCircle2, MessageSquare } from 'lucide-react';

interface EvaluationCompletedPanelProps {
    assignment: AssignmentDetail;
}

function formatScore(value: number | null): string {
    if (value === null) {
        return '—';
    }

    return Number(value.toFixed(4)).toLocaleString('pt-BR', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 4,
    });
}

export function EvaluationCompletedPanel({ assignment }: EvaluationCompletedPanelProps) {
    return (
        <>
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                    <CheckCircle2 className="size-5" />
                    <h2 className="text-base font-black uppercase">Avaliação concluída</h2>
                </div>
                <span className="nb-badge bg-amber-300 text-sm text-neutral-950">
                    Nota calculada: {formatScore(assignment.computed_score)}
                </span>
            </div>

            {assignment.completed_at && (
                <p className="text-xs font-semibold opacity-75">
                    Concluída em {formatDateTime(assignment.completed_at)}
                </p>
            )}

            <div className="flex flex-col gap-3">
                {assignment.scores.map((item) => (
                    <div key={item.criterion_id} className="nb-card-muted flex flex-col gap-2 p-4">
                        <div className="flex items-center justify-between gap-3">
                            <div>
                                <p className="font-bold">{item.criterion_name}</p>
                                <span className="nb-code mt-1">{item.criterion_key}</span>
                            </div>
                            <span className="nb-badge bg-emerald-300 text-sm text-neutral-950">
                                {formatScore(item.score)}
                            </span>
                        </div>

                        {item.comment && (
                            <p className="border-t border-dashed border-current/25 pt-2 text-sm opacity-85">
                                {item.comment}
                            </p>
                        )}
                    </div>
                ))}
            </div>

            {assignment.feedback && (
                <div className="flex flex-col gap-1.5 pt-2">
                    <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase opacity-75">
                        <MessageSquare className="size-3.5" />
                        Feedback geral
                    </div>
                    <div className="nb-card-muted whitespace-pre-wrap p-4 text-sm leading-relaxed">
                        {assignment.feedback}
                    </div>
                </div>
            )}
        </>
    );
}