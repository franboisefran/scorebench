import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { type ChallengeStatus, type EvaluatorSummary, type StatusOption } from '@/types/scorebench';
import { Head, Link, useForm } from '@inertiajs/react';
import { ArrowLeft, Plus, Sigma, Trash2, Users } from 'lucide-react';
import { type SubmitEvent } from 'react';

interface CreateChallengeProps {
    evaluators: EvaluatorSummary[];
    availableStatuses: StatusOption[];
}

type CriterionFormItem = {
    name: string;
    key: string;
    min_score: number;
    max_score: number;
    sort_order: number;
};

type ChallengeFormData = {
    title: string;
    description: string;
    formula: string;
    evaluators_per_submission: number;
    status: ChallengeStatus;
    criteria: CriterionFormItem[];
    evaluator_ids: number[];
};

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Desafios', href: '/challenges' },
    { title: 'Novo desafio', href: '/challenges/create' },
];

export default function ChallengesCreate({ evaluators, availableStatuses }: CreateChallengeProps) {
    const { data, setData, post, processing, errors } = useForm<ChallengeFormData>({
        title: '',
        description: '',
        formula: '',
        evaluators_per_submission: 2,
        status: 'draft',
        criteria: [
            { name: '', key: '', min_score: 0, max_score: 10, sort_order: 1 },
            { name: '', key: '', min_score: 0, max_score: 10, sort_order: 2 },
        ],
        evaluator_ids: [],
    });

    const errorMap = errors as Record<string, string | undefined>;

    function handleSubmit(event: SubmitEvent<HTMLFormElement>): void {
        event.preventDefault();
        post('/challenges');
    }

    function addCriterion(): void {
        setData('criteria', [
            ...data.criteria,
            {
                name: '',
                key: '',
                min_score: 0,
                max_score: 10,
                sort_order: data.criteria.length + 1,
            },
        ]);
    }

    function removeCriterion(index: number): void {
        if (data.criteria.length <= 1) {
            return;
        }

        const updated = data.criteria
            .filter((_, i) => i !== index)
            .map((item, i) => ({ ...item, sort_order: i + 1 }));

        setData('criteria', updated);
    }

    function updateCriterion<K extends keyof CriterionFormItem>(
        index: number,
        field: K,
        value: CriterionFormItem[K],
    ): void {
        const updated = data.criteria.map((item, i) => (i === index ? { ...item, [field]: value } : item));
        setData('criteria', updated);
    }

    function toggleEvaluator(evaluatorId: number): void {
        const exists = data.evaluator_ids.includes(evaluatorId);
        setData(
            'evaluator_ids',
            exists ? data.evaluator_ids.filter((id) => id !== evaluatorId) : [...data.evaluator_ids, evaluatorId],
        );
    }

    function appendKeyToFormula(key: string): void {
        const trimmed = data.formula.trim();
        setData('formula', trimmed === '' ? key : `${trimmed} ${key}`);
    }

    const validKeys = data.criteria
        .map((criterion) => criterion.key.trim())
        .filter((key) => /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(key));

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Novo desafio" />

            <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 p-4 md:p-6">
                <div className="flex items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-black tracking-tight sm:text-3xl">Criar desafio</h1>
                        <p className="mt-1 text-sm opacity-80">
                            Defina os critérios, a fórmula de cálculo e os avaliadores vinculados
                        </p>
                    </div>

                    <Link href="/challenges" className="nb-btn nb-btn-secondary shrink-0">
                        <ArrowLeft className="size-4" />
                        Voltar
                    </Link>
                </div>

                <form onSubmit={handleSubmit} className="flex flex-col gap-6">
                    {/* Informações principais */}
                    <section className="nb-card flex flex-col gap-4 p-5">
                        <h2 className="text-base font-black uppercase">1. Dados do desafio</h2>

                        <div className="flex flex-col gap-1.5">
                            <label htmlFor="title" className="text-xs font-extrabold uppercase">
                                Título
                            </label>
                            <input
                                id="title"
                                type="text"
                                className="nb-input"
                                value={data.title}
                                onChange={(e) => setData('title', e.target.value)}
                                required
                            />
                            {errorMap.title && <p className="text-xs font-bold text-rose-600">{errorMap.title}</p>}
                        </div>

                        <div className="flex flex-col gap-1.5">
                            <label htmlFor="description" className="text-xs font-extrabold uppercase">
                                Descrição
                            </label>
                            <textarea
                                id="description"
                                rows={3}
                                className="nb-input"
                                value={data.description}
                                onChange={(e) => setData('description', e.target.value)}
                            />
                            {errorMap.description && (
                                <p className="text-xs font-bold text-rose-600">{errorMap.description}</p>
                            )}
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="flex flex-col gap-1.5">
                                <label htmlFor="evaluators_per_submission" className="text-xs font-extrabold uppercase">
                                    Avaliadores por submissão
                                </label>
                                <input
                                    id="evaluators_per_submission"
                                    type="number"
                                    min={1}
                                    max={20}
                                    className="nb-input"
                                    value={data.evaluators_per_submission}
                                    onChange={(e) => setData('evaluators_per_submission', Number(e.target.value))}
                                    required
                                />
                                {errorMap.evaluators_per_submission && (
                                    <p className="text-xs font-bold text-rose-600">
                                        {errorMap.evaluators_per_submission}
                                    </p>
                                )}
                            </div>

                            <div className="flex flex-col gap-1.5">
                                <label htmlFor="status" className="text-xs font-extrabold uppercase">
                                    Status inicial
                                </label>
                                <select
                                    id="status"
                                    className="nb-input"
                                    value={data.status}
                                    onChange={(e) => setData('status', e.target.value as ChallengeStatus)}
                                >
                                    {availableStatuses.map((option) => (
                                        <option key={option.value} value={option.value}>
                                            {option.label}
                                        </option>
                                    ))}
                                </select>
                                {errorMap.status && (
                                    <p className="text-xs font-bold text-rose-600">{errorMap.status}</p>
                                )}
                            </div>
                        </div>
                    </section>

                    {/* Critérios */}
                    <section className="nb-card flex flex-col gap-4 p-5">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <h2 className="text-base font-black uppercase">2. Critérios de avaliação</h2>
                                <p className="text-xs opacity-75">
                                    A ordem abaixo define também a prioridade de desempate no ranking
                                </p>
                            </div>

                            <button type="button" onClick={addCriterion} className="nb-btn nb-btn-info">
                                <Plus className="size-4" />
                                Adicionar critério
                            </button>
                        </div>

                        {errorMap.criteria && <p className="text-xs font-bold text-rose-600">{errorMap.criteria}</p>}

                        <div className="flex flex-col gap-3">
                            {data.criteria.map((criterion, index) => (
                                <div
                                    key={index}
                                    className="nb-card-muted grid gap-3 p-4 sm:grid-cols-12 sm:items-end"
                                >
                                    <div className="flex flex-col gap-1 sm:col-span-4">
                                        <label className="text-xs font-extrabold uppercase">Nome</label>
                                        <input
                                            type="text"
                                            className="nb-input"
                                            value={criterion.name}
                                            onChange={(e) => updateCriterion(index, 'name', e.target.value)}
                                            placeholder="Ex.: Arquitetura"
                                            required
                                        />
                                        {errorMap[`criteria.${index}.name`] && (
                                            <p className="text-xs font-bold text-rose-600">
                                                {errorMap[`criteria.${index}.name`]}
                                            </p>
                                        )}
                                    </div>

                                    <div className="flex flex-col gap-1 sm:col-span-3">
                                        <label className="text-xs font-extrabold uppercase">Chave na fórmula</label>
                                        <input
                                            type="text"
                                            className="nb-input font-mono"
                                            value={criterion.key}
                                            onChange={(e) => updateCriterion(index, 'key', e.target.value)}
                                            placeholder="architecture"
                                            required
                                        />
                                        {errorMap[`criteria.${index}.key`] && (
                                            <p className="text-xs font-bold text-rose-600">
                                                {errorMap[`criteria.${index}.key`]}
                                            </p>
                                        )}
                                    </div>

                                    <div className="flex flex-col gap-1 sm:col-span-2">
                                        <label className="text-xs font-extrabold uppercase">Mín.</label>
                                        <input
                                            type="number"
                                            step="0.1"
                                            className="nb-input"
                                            value={criterion.min_score}
                                            onChange={(e) =>
                                                updateCriterion(index, 'min_score', Number(e.target.value))
                                            }
                                            required
                                        />
                                    </div>

                                    <div className="flex flex-col gap-1 sm:col-span-2">
                                        <label className="text-xs font-extrabold uppercase">Máx.</label>
                                        <input
                                            type="number"
                                            step="0.1"
                                            className="nb-input"
                                            value={criterion.max_score}
                                            onChange={(e) =>
                                                updateCriterion(index, 'max_score', Number(e.target.value))
                                            }
                                            required
                                        />
                                    </div>

                                    <div className="flex justify-end sm:col-span-1">
                                        <button
                                            type="button"
                                            onClick={() => removeCriterion(index)}
                                            disabled={data.criteria.length <= 1}
                                            className="nb-btn nb-btn-danger px-2.5"
                                            title="Remover critério"
                                        >
                                            <Trash2 className="size-4" />
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </section>

                    {/* Fórmula */}
                    <section className="nb-card flex flex-col gap-3 p-5">
                        <div className="flex items-center gap-2">
                            <Sigma className="size-4" />
                            <h2 className="text-base font-black uppercase">3. Fórmula de cálculo</h2>
                        </div>

                        <p className="text-xs opacity-75">
                            Use as chaves definidas acima com os operadores <code>+</code>, <code>-</code>,{' '}
                            <code>*</code>, <code>/</code> e parênteses.
                        </p>

                        <input
                            id="formula"
                            type="text"
                            className="nb-input font-mono font-bold"
                            value={data.formula}
                            onChange={(e) => setData('formula', e.target.value)}
                            placeholder="(architecture * 0.6) + (code * 0.4)"
                            required
                        />

                        {validKeys.length > 0 && (
                            <div className="flex flex-wrap items-center gap-2 pt-1">
                                <span className="text-xs font-bold opacity-75">Inserir variável:</span>
                                {validKeys.map((key) => (
                                    <button
                                        key={key}
                                        type="button"
                                        onClick={() => appendKeyToFormula(key)}
                                        className="nb-code cursor-pointer hover:bg-yellow-300 hover:text-black"
                                    >
                                        {key}
                                    </button>
                                ))}
                            </div>
                        )}

                        {errorMap.formula && <p className="text-xs font-bold text-rose-600">{errorMap.formula}</p>}
                    </section>

                    {/* Banca de avaliadores */}
                    <section className="nb-card flex flex-col gap-3 p-5">
                        <div className="flex items-center gap-2">
                            <Users className="size-4" />
                            <h2 className="text-base font-black uppercase">4. Avaliadores vinculados</h2>
                        </div>

                        {evaluators.length === 0 ? (
                            <p className="text-sm opacity-75">
                                Nenhum usuário com perfil de avaliador cadastrado no momento.
                            </p>
                        ) : (
                            <div className="grid gap-3 sm:grid-cols-2">
                                {evaluators.map((evaluator) => {
                                    const checked = data.evaluator_ids.includes(evaluator.id);

                                    return (
                                        <label
                                            key={evaluator.id}
                                            className={`nb-card-muted flex cursor-pointer items-center gap-3 p-3 ${
                                                checked ? 'bg-lime-200 text-black' : ''
                                            }`}
                                        >
                                            <input
                                                type="checkbox"
                                                checked={checked}
                                                onChange={() => toggleEvaluator(evaluator.id)}
                                                className="size-4 accent-black"
                                            />
                                            <div className="min-w-0">
                                                <p className="truncate text-sm font-bold">{evaluator.name}</p>
                                                <p className="truncate text-xs opacity-75">{evaluator.email}</p>
                                            </div>
                                        </label>
                                    );
                                })}
                            </div>
                        )}
                    </section>

                    <div className="flex items-center justify-end gap-3">
                        <Link href="/challenges" className="nb-btn nb-btn-secondary">
                            Cancelar
                        </Link>
                        <button type="submit" disabled={processing} className="nb-btn nb-btn-primary">
                            {processing ? 'Salvando...' : 'Salvar desafio'}
                        </button>
                    </div>
                </form>
            </div>
        </AppLayout>
    );
}