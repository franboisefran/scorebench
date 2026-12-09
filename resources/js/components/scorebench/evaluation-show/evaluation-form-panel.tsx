import { EvaluationConfirmModal } from '@/components/scorebench/evaluation-confirm-modal';
import { type CriterionItem } from '@/types/scorebench';
import { useForm } from '@inertiajs/react';
import { Send } from 'lucide-react';
import { type SubmitEvent, useState } from 'react';

interface EvaluationFormPanelProps {
    assignmentId: number;
    submissionTitle: string;
    criteria: CriterionItem[];
}

type EvaluationFormData = {
    scores: Record<string, string>;
    comments: Record<string, string>;
    feedback: string;
};

function sanitizeScoreInput(raw: string, minScore: number, maxScore: number): string {
    const normalized = raw.replace(',', '.');
    const allowNegative = minScore < 0;
    const maxIntDigits = Math.max(
        String(Math.floor(Math.abs(maxScore))).length,
        String(Math.floor(Math.abs(minScore))).length,
        1,
    );

    let cleaned = normalized.replace(allowNegative ? /[^0-9.-]/g : /[^0-9.]/g, '');

    const isNegative = allowNegative && cleaned.startsWith('-');
    cleaned = cleaned.replace(/-/g, '');

    const parts = cleaned.split('.');
    const intPart = parts[0].slice(0, maxIntDigits);
    const hasDecimal = parts.length > 1;
    const decPart = hasDecimal ? parts.slice(1).join('').slice(0, 2) : '';

    return `${isNegative ? '-' : ''}${intPart}${hasDecimal ? `.${decPart}` : ''}`;
}

function getScoreValidationError(value: string, criterion: CriterionItem): string | null {
    const trimmed = value.trim();
    if (trimmed === '') {
        return null;
    }

    if (trimmed === '.' || trimmed === '-' || trimmed === '-.') {
        return 'Informe um número válido';
    }

    const parsed = Number(trimmed);
    if (Number.isNaN(parsed)) {
        return 'Informe um número válido';
    }

    if (parsed < criterion.min_score || parsed > criterion.max_score) {
        return `A nota deve estar entre ${criterion.min_score} e ${criterion.max_score}`;
    }

    return null;
}

export function EvaluationFormPanel({ assignmentId, submissionTitle, criteria }: EvaluationFormPanelProps) {
    const [confirmOpen, setConfirmOpen] = useState(false);

    const initialScores: Record<string, string> = {};
    const initialComments: Record<string, string> = {};

    for (const criterion of criteria) {
        initialScores[criterion.key] = '';
        initialComments[criterion.key] = '';
    }

    const { data, setData, post, processing, errors } = useForm<EvaluationFormData>({
        scores: initialScores,
        comments: initialComments,
        feedback: '',
    });

    const errorMap = errors as Record<string, string | undefined>;
    const clientScoreErrors: Record<string, string | null> = {};
    let hasInvalidScores = false;

    for (const criterion of criteria) {
        const validationError = getScoreValidationError(data.scores[criterion.key] ?? '', criterion);
        clientScoreErrors[criterion.key] = validationError;
        if (validationError !== null) {
            hasInvalidScores = true;
        }
    }

    function handleRequestConfirm(event: SubmitEvent<HTMLFormElement>): void {
        event.preventDefault();
        if (hasInvalidScores) {
            return;
        }
        setConfirmOpen(true);
    }

    function handleConfirmSubmit(): void {
        post(`/evaluations/${assignmentId}/submit`, {
            preserveScroll: true,
            onSuccess: () => setConfirmOpen(false),
            onError: () => setConfirmOpen(false),
        });
    }

    function updateScore(criterion: CriterionItem, rawValue: string): void {
        const sanitized = sanitizeScoreInput(rawValue, criterion.min_score, criterion.max_score);
        setData('scores', {
            ...data.scores,
            [criterion.key]: sanitized,
        });
    }

    function updateComment(criterionKey: string, value: string): void {
        setData('comments', {
            ...data.comments,
            [criterionKey]: value,
        });
    }

    return (
        <>
            <div>
                <h2 className="text-base font-black uppercase">Lançar avaliação</h2>
                <p className="text-xs opacity-75">
                    A nota final será calculada automaticamente no servidor a partir da fórmula do desafio
                </p>
            </div>

            {errorMap.scores && (
                <div className="nb-card-muted bg-rose-200 p-3 text-sm font-bold text-black">{errorMap.scores}</div>
            )}

            <form onSubmit={handleRequestConfirm} className="flex flex-col gap-4">
                {criteria.map((criterion) => {
                    const scoreError = clientScoreErrors[criterion.key] ?? errorMap[`scores.${criterion.key}`];

                    return (
                        <div key={criterion.id} className="nb-card-muted flex flex-col gap-3 p-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                    <label htmlFor={`score-${criterion.key}`} className="text-sm font-black">
                                        {criterion.name}
                                    </label>
                                    <div className="mt-1 flex items-center gap-2">
                                        <span className="nb-code">{criterion.key}</span>
                                        <span className="text-xs font-bold opacity-75">
                                            Faixa: {criterion.min_score} a {criterion.max_score}
                                        </span>
                                    </div>
                                </div>

                                <div className="w-32">
                                    <input
                                        id={`score-${criterion.key}`}
                                        type="text"
                                        inputMode="decimal"
                                        autoComplete="off"
                                        placeholder={`${criterion.min_score}–${criterion.max_score}`}
                                        className={`nb-input text-right font-mono font-black ${
                                            scoreError ? 'border-rose-600 bg-rose-50 text-rose-700' : ''
                                        }`}
                                        value={data.scores[criterion.key] ?? ''}
                                        onChange={(e) => updateScore(criterion, e.target.value)}
                                        required
                                    />
                                </div>
                            </div>

                            {scoreError && <p className="text-xs font-bold text-rose-600">{scoreError}</p>}

                            <div className="flex flex-col gap-1">
                                <label
                                    htmlFor={`comment-${criterion.key}`}
                                    className="text-[11px] font-extrabold uppercase opacity-75"
                                >
                                    Comentário do critério (opcional)
                                </label>
                                <input
                                    id={`comment-${criterion.key}`}
                                    type="text"
                                    className="nb-input"
                                    value={data.comments[criterion.key] ?? ''}
                                    onChange={(e) => updateComment(criterion.key, e.target.value)}
                                />
                                {errorMap[`comments.${criterion.key}`] && (
                                    <p className="text-xs font-bold text-rose-600">
                                        {errorMap[`comments.${criterion.key}`]}
                                    </p>
                                )}
                            </div>
                        </div>
                    );
                })}

                <div className="flex flex-col gap-1.5">
                    <label htmlFor="feedback" className="text-xs font-extrabold uppercase">
                        Feedback geral (opcional)
                    </label>
                    <textarea
                        id="feedback"
                        rows={4}
                        className="nb-input"
                        value={data.feedback}
                        onChange={(e) => setData('feedback', e.target.value)}
                    />
                    {errorMap.feedback && <p className="text-xs font-bold text-rose-600">{errorMap.feedback}</p>}
                </div>

                <div className="flex flex-col items-end gap-1.5">
                    <button
                        type="submit"
                        disabled={processing || hasInvalidScores}
                        className="nb-btn nb-btn-primary"
                    >
                        <Send className="size-4" />
                        Concluir avaliação
                    </button>
                    <p className="text-[11px] font-semibold opacity-65">
                        Avaliação definitiva — você poderá revisar as notas antes de confirmar
                    </p>
                </div>
            </form>

            <EvaluationConfirmModal
                open={confirmOpen}
                processing={processing}
                submissionTitle={submissionTitle}
                criteria={criteria}
                scores={data.scores}
                feedback={data.feedback}
                onClose={() => setConfirmOpen(false)}
                onConfirm={handleConfirmSubmit}
            />
        </>
    );
}