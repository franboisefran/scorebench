import { sanitizeScoreInput, slugifyKey } from '@/lib/scorebench';
import { ArrowDown, ArrowUp, ListOrdered, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { type CriterionFormItem, type FormErrorMap } from './types';

interface ChallengeCriteriaSectionProps {
    criteria: CriterionFormItem[];
    errors: FormErrorMap;
    onChange: (criteria: CriterionFormItem[]) => void;
}

export function ChallengeCriteriaSection({ criteria, errors, onChange }: ChallengeCriteriaSectionProps) {
    const [manualKeys, setManualKeys] = useState<boolean[]>(() => criteria.map((item) => item.key.trim() !== ''));

    function addCriterion(): void {
        onChange([
            ...criteria,
            {
                name: '',
                key: '',
                min_score: '0',
                max_score: '10',
                sort_order: criteria.length + 1,
            },
        ]);
        setManualKeys((prev) => [...prev, false]);
    }

    function removeCriterion(index: number): void {
        if (criteria.length <= 1) {
            return;
        }

        const updated = criteria
            .filter((_, i) => i !== index)
            .map((item, i) => ({ ...item, sort_order: i + 1 }));

        onChange(updated);
        setManualKeys((prev) => prev.filter((_, i) => i !== index));
    }

    function moveCriterion(index: number, direction: -1 | 1): void {
        const targetIndex = index + direction;
        if (targetIndex < 0 || targetIndex >= criteria.length) {
            return;
        }

        const updated = [...criteria];
        [updated[index], updated[targetIndex]] = [updated[targetIndex], updated[index]];
        onChange(updated.map((item, i) => ({ ...item, sort_order: i + 1 })));

        setManualKeys((prev) => {
            const next = [...prev];
            [next[index], next[targetIndex]] = [next[targetIndex], next[index]];
            return next;
        });
    }

    function updateField<K extends keyof CriterionFormItem>(
        index: number,
        field: K,
        value: CriterionFormItem[K],
    ): void {
        onChange(criteria.map((item, i) => (i === index ? { ...item, [field]: value } : item)));
    }

    function updateName(index: number, value: string): void {
        const isManual = manualKeys[index] ?? false;
        onChange(
            criteria.map((item, i) => {
                if (i !== index) {
                    return item;
                }

                return {
                    ...item,
                    name: value,
                    key: isManual ? item.key : slugifyKey(value),
                };
            }),
        );
    }

    function updateKey(index: number, value: string): void {
        setManualKeys((prev) => prev.map((flag, i) => (i === index ? value.trim() !== '' : flag)));
        updateField(index, 'key', value);
    }

    return (
        <section className="nb-card flex flex-col gap-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <div className="flex items-center gap-2">
                        <ListOrdered className="size-4" />
                        <h2 className="text-base font-black uppercase">3. Critérios de avaliação</h2>
                    </div>
                    <p className="mt-0.5 text-xs opacity-75">
                        A ordem abaixo define também a prioridade de desempate no ranking
                    </p>
                </div>

                <button type="button" onClick={addCriterion} className="nb-btn nb-btn-info">
                    <Plus className="size-4" />
                    Adicionar critério
                </button>
            </div>

            {errors.criteria && <p className="text-xs font-bold text-rose-600">{errors.criteria}</p>}

            <div className="flex flex-col gap-3">
                {criteria.map((criterion, index) => {
                    const invalidRange =
                        criterion.min_score !== '' &&
                        criterion.max_score !== '' &&
                        Number(criterion.min_score) >= Number(criterion.max_score);

                    return (
                        <div key={index} className="nb-card-muted flex flex-col gap-3 p-4">
                            <div className="flex items-center justify-between gap-2 border-b border-black/15 pb-2 dark:border-white/15">
                                <div className="flex items-center gap-2">
                                    <span className="inline-flex items-center rounded-xs border-2 border-black bg-amber-300 px-1.5 py-0.5 font-mono text-xs font-black text-neutral-950">
                                        #{index + 1}
                                    </span>
                                    <span className="text-[11px] font-extrabold uppercase opacity-65">
                                        {index === 0 ? '1ª prioridade de desempate' : `${index + 1}ª prioridade`}
                                    </span>
                                </div>

                                <div className="flex items-center gap-1.5">
                                    <button
                                        type="button"
                                        onClick={() => moveCriterion(index, -1)}
                                        disabled={index === 0}
                                        className="nb-btn nb-btn-secondary px-2 py-1 disabled:opacity-40"
                                        title="Subir prioridade"
                                    >
                                        <ArrowUp className="size-3.5" />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => moveCriterion(index, 1)}
                                        disabled={index === criteria.length - 1}
                                        className="nb-btn nb-btn-secondary px-2 py-1 disabled:opacity-40"
                                        title="Descer prioridade"
                                    >
                                        <ArrowDown className="size-3.5" />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => removeCriterion(index)}
                                        disabled={criteria.length <= 1}
                                        className="nb-btn nb-btn-danger px-2 py-1 disabled:opacity-40"
                                        title="Remover critério"
                                    >
                                        <Trash2 className="size-3.5" />
                                    </button>
                                </div>
                            </div>

                            <div className="grid gap-3 sm:grid-cols-12">
                                <div className="flex flex-col gap-1 sm:col-span-5">
                                    <label className="text-xs font-extrabold uppercase">
                                        Nome <span className="text-rose-600">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        className="nb-input"
                                        value={criterion.name}
                                        onChange={(e) => updateName(index, e.target.value)}
                                        placeholder="Ex.: Arquitetura"
                                        required
                                    />
                                    {errors[`criteria.${index}.name`] && (
                                        <p className="text-xs font-bold text-rose-600">
                                            {errors[`criteria.${index}.name`]}
                                        </p>
                                    )}
                                </div>

                                <div className="flex flex-col gap-1 sm:col-span-3">
                                    <label className="text-xs font-extrabold uppercase">
                                        Chave na fórmula <span className="text-rose-600">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        className="nb-input font-mono"
                                        value={criterion.key}
                                        onChange={(e) => updateKey(index, e.target.value)}
                                        placeholder="arquitetura"
                                        required
                                    />
                                    {errors[`criteria.${index}.key`] && (
                                        <p className="text-xs font-bold text-rose-600">
                                            {errors[`criteria.${index}.key`]}
                                        </p>
                                    )}
                                </div>

                                <div className="flex flex-col gap-1 sm:col-span-2">
                                    <label className="text-xs font-extrabold uppercase">Mín.</label>
                                    <input
                                        type="number"
                                        min={0}
                                        max={100}
                                        step={1}
                                        className="nb-input"
                                        value={criterion.min_score}
                                        onKeyDown={(e) => {
                                            if (['-', '+', 'e', 'E'].includes(e.key)) {
                                                e.preventDefault();
                                            }
                                        }}
                                        onChange={(e) =>
                                            updateField(index, 'min_score', sanitizeScoreInput(e.target.value))
                                        }
                                        required
                                    />
                                </div>

                                <div className="flex flex-col gap-1 sm:col-span-2">
                                    <label className="text-xs font-extrabold uppercase">Máx.</label>
                                    <input
                                        type="number"
                                        min={0}
                                        max={100}
                                        step={1}
                                        className="nb-input"
                                        value={criterion.max_score}
                                        onKeyDown={(e) => {
                                            if (['-', '+', 'e', 'E'].includes(e.key)) {
                                                e.preventDefault();
                                            }
                                        }}
                                        onChange={(e) =>
                                            updateField(index, 'max_score', sanitizeScoreInput(e.target.value))
                                        }
                                        required
                                    />
                                </div>
                            </div>

                            {invalidRange && (
                                <p className="text-xs font-bold text-rose-600">
                                    A nota mínima deve ser menor que a nota máxima
                                </p>
                            )}
                        </div>
                    );
                })}
            </div>
        </section>
    );
}