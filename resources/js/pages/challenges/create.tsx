import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { type ChallengeStatus, type EvaluatorSummary, type StatusOption } from '@/types/scorebench';
import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowDown,
    ArrowLeft,
    ArrowUp,
    ExternalLink,
    FileText,
    ListOrdered,
    Plus,
    RefreshCw,
    Sigma,
    Trash2,
    UserPlus,
    Users,
} from 'lucide-react';
import { type SubmitEvent, useState } from 'react';

interface CreateChallengeProps {
    evaluators: EvaluatorSummary[];
    availableStatuses: StatusOption[];
}

type CriterionFormItem = {
    name: string;
    key: string;
    min_score: string;
    max_score: string;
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

const FORMULA_OPERATORS = ['+', '-', '*', '/', '(', ')'] as const;

function slugifyKey(name: string): string {
    const normalized = name
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '');

    if (normalized === '') {
        return '';
    }

    return /^[0-9]/.test(normalized) ? `c_${normalized}` : normalized;
}

function sanitizeScoreInput(raw: string): string {
    if (raw === '') {
        return '';
    }

    const cleaned = raw.replace(/[^0-9.,]/g, '').replace(',', '.');
    return cleaned.replace(/^0+(?=\d)/, '');
}

export default function ChallengesCreate({ evaluators, availableStatuses }: CreateChallengeProps) {
    const { data, setData, post, processing, errors, transform } = useForm<ChallengeFormData>({
        title: '',
        description: '',
        formula: '',
        evaluators_per_submission: 2,
        status: 'draft',
        criteria: [
            { name: '', key: '', min_score: '0', max_score: '10', sort_order: 1 },
            { name: '', key: '', min_score: '0', max_score: '10', sort_order: 2 },
        ],
        evaluator_ids: [],
    });

    const [manualKeys, setManualKeys] = useState<boolean[]>([false, false]);
    const [reloadingEvaluators, setReloadingEvaluators] = useState(false);

    const errorMap = errors as Record<string, string | undefined>;

    function handleSubmit(event: SubmitEvent<HTMLFormElement>): void {
        event.preventDefault();
        transform((formData) => ({
            ...formData,
            criteria: formData.criteria.map((item) => ({
                ...item,
                min_score: item.min_score === '' ? 0 : Number(item.min_score),
                max_score: item.max_score === '' ? 0 : Number(item.max_score),
            })),
        }));
        post('/challenges');
    }

    function reloadEvaluators(): void {
        setReloadingEvaluators(true);
        router.reload({
            only: ['evaluators'],
            onFinish: () => setReloadingEvaluators(false),
        });
    }

    function addCriterion(): void {
        setData('criteria', [
            ...data.criteria,
            {
                name: '',
                key: '',
                min_score: '0',
                max_score: '10',
                sort_order: data.criteria.length + 1,
            },
        ]);
        setManualKeys((prev) => [...prev, false]);
    }

    function removeCriterion(index: number): void {
        if (data.criteria.length <= 1) {
            return;
        }

        const updated = data.criteria
            .filter((_, i) => i !== index)
            .map((item, i) => ({ ...item, sort_order: i + 1 }));

        setData('criteria', updated);
        setManualKeys((prev) => prev.filter((_, i) => i !== index));
    }

    function moveCriterion(index: number, direction: -1 | 1): void {
        const targetIndex = index + direction;
        if (targetIndex < 0 || targetIndex >= data.criteria.length) {
            return;
        }

        const updated = [...data.criteria];
        [updated[index], updated[targetIndex]] = [updated[targetIndex], updated[index]];
        setData(
            'criteria',
            updated.map((item, i) => ({ ...item, sort_order: i + 1 })),
        );

        setManualKeys((prev) => {
            const next = [...prev];
            [next[index], next[targetIndex]] = [next[targetIndex], next[index]];
            return next;
        });
    }

    function updateCriterionName(index: number, value: string): void {
        const isManual = manualKeys[index] ?? false;
        const updated = data.criteria.map((item, i) => {
            if (i !== index) {
                return item;
            }

            return {
                ...item,
                name: value,
                key: isManual ? item.key : slugifyKey(value),
            };
        });

        setData('criteria', updated);
    }

    function updateCriterionKey(index: number, value: string): void {
        setManualKeys((prev) => prev.map((flag, i) => (i === index ? value.trim() !== '' : flag)));
        updateCriterion(index, 'key', value);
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

    function appendTokenToFormula(token: string): void {
        const trimmed = data.formula.trim();
        setData('formula', trimmed === '' ? token : `${trimmed} ${token}`);
    }

    const validKeys = Array.from(
        new Set(
            data.criteria
                .map((criterion) => criterion.key.trim())
                .filter((key) => /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(key)),
        ),
    );

    const hasInsufficientEvaluators =
        data.status !== 'draft' && data.evaluator_ids.length < data.evaluators_per_submission;

    const hasInvalidScoreRange = data.criteria.some(
        (criterion) =>
            criterion.min_score !== '' &&
            criterion.max_score !== '' &&
            Number(criterion.min_score) >= Number(criterion.max_score),
    );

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
                    {/* 1. Dados do desafio */}
                    <section className="nb-card flex flex-col gap-4 p-5">
                        <div className="flex items-center gap-2">
                            <FileText className="size-4" />
                            <h2 className="text-base font-black uppercase">1. Dados do desafio</h2>
                        </div>

                        <div className="flex flex-col gap-1.5">
                            <label htmlFor="title" className="text-xs font-extrabold uppercase">
                                Título <span className="text-rose-600">*</span>
                            </label>
                            <input
                                id="title"
                                type="text"
                                className="nb-input"
                                value={data.title}
                                onChange={(e) => setData('title', e.target.value)}
                                placeholder="Ex.: Hackathon de APIs REST — Edição 2026"
                                required
                            />
                            {errorMap.title && <p className="text-xs font-bold text-rose-600">{errorMap.title}</p>}
                        </div>

                        <div className="flex flex-col gap-1.5">
                            <label htmlFor="description" className="text-xs font-extrabold uppercase">
                                Descrição <span className="font-semibold normal-case opacity-60">(opcional)</span>
                            </label>
                            <textarea
                                id="description"
                                rows={3}
                                className="nb-input"
                                value={data.description}
                                onChange={(e) => setData('description', e.target.value)}
                                placeholder="Explique o objetivo do desafio, o que deve ser entregue e as regras gerais para os participantes..."
                            />
                            {errorMap.description && (
                                <p className="text-xs font-bold text-rose-600">{errorMap.description}</p>
                            )}
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="flex flex-col gap-1.5">
                                <label htmlFor="evaluators_per_submission" className="text-xs font-extrabold uppercase">
                                    Avaliadores por submissão <span className="text-rose-600">*</span>
                                </label>
                                <input
                                    id="evaluators_per_submission"
                                    type="number"
                                    min={1}
                                    max={20}
                                    step={1}
                                    className="nb-input"
                                    value={data.evaluators_per_submission}
                                    onKeyDown={(e) => {
                                        if (['-', '+', 'e', 'E', '.', ','].includes(e.key)) {
                                            e.preventDefault();
                                        }
                                    }}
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
                                    Status inicial <span className="text-rose-600">*</span>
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

                        {hasInsufficientEvaluators && (
                            <div className="flex items-start gap-2.5 rounded-md border-2 border-black bg-amber-100 p-3 text-xs text-neutral-950 dark:bg-amber-950/50 dark:text-amber-100">
                                <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                                <p className="font-semibold">
                                    Você selecionou um status ativo com apenas{' '}
                                    <strong>{data.evaluator_ids.length}</strong> avaliador(es) vinculado(s), mas pediu{' '}
                                    <strong>{data.evaluators_per_submission}</strong> por submissão. Você ainda pode
                                    salvar, mas precisará vincular mais avaliadores antes de distribuir as notas
                                </p>
                            </div>
                        )}
                    </section>

                    {/* 2. Critérios de avaliação */}
                    <section className="nb-card flex flex-col gap-4 p-5">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <div className="flex items-center gap-2">
                                    <ListOrdered className="size-4" />
                                    <h2 className="text-base font-black uppercase">2. Critérios de avaliação</h2>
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

                        {errorMap.criteria && <p className="text-xs font-bold text-rose-600">{errorMap.criteria}</p>}

                        <div className="flex flex-col gap-3">
                            {data.criteria.map((criterion, index) => {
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
                                                    {index === 0
                                                        ? '1ª prioridade de desempate'
                                                        : `${index + 1}ª prioridade`}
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
                                                    disabled={index === data.criteria.length - 1}
                                                    className="nb-btn nb-btn-secondary px-2 py-1 disabled:opacity-40"
                                                    title="Descer prioridade"
                                                >
                                                    <ArrowDown className="size-3.5" />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => removeCriterion(index)}
                                                    disabled={data.criteria.length <= 1}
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
                                                    onChange={(e) => updateCriterionName(index, e.target.value)}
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
                                                <label className="text-xs font-extrabold uppercase">
                                                    Chave na fórmula <span className="text-rose-600">*</span>
                                                </label>
                                                <input
                                                    type="text"
                                                    className="nb-input font-mono"
                                                    value={criterion.key}
                                                    onChange={(e) => updateCriterionKey(index, e.target.value)}
                                                    placeholder="arquitetura"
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
                                                        updateCriterion(
                                                            index,
                                                            'min_score',
                                                            sanitizeScoreInput(e.target.value),
                                                        )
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
                                                        updateCriterion(
                                                            index,
                                                            'max_score',
                                                            sanitizeScoreInput(e.target.value),
                                                        )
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

                    {/* 3. Fórmula de cálculo */}
                    <section className="nb-card flex flex-col gap-3 p-5">
                        <div className="flex items-center gap-2">
                            <Sigma className="size-4" />
                            <h2 className="text-base font-black uppercase">
                                3. Fórmula de cálculo <span className="text-rose-600">*</span>
                            </h2>
                        </div>

                        <p className="text-xs opacity-75">
                            Use as chaves definidas acima com os operadores <code>+</code>, <code>-</code>,{' '}
                            <code>*</code>, <code>/</code> e parênteses
                        </p>

                        <input
                            id="formula"
                            type="text"
                            className="nb-input font-mono font-bold"
                            value={data.formula}
                            onChange={(e) => setData('formula', e.target.value)}
                            placeholder="(arquitetura * 0.6) + (codigo * 0.4)"
                            required
                        />

                        {validKeys.length > 0 ? (
                            <div className="flex flex-col gap-2 pt-1">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-xs font-bold opacity-75">Variáveis:</span>
                                    {validKeys.map((key) => (
                                        <button
                                            key={key}
                                            type="button"
                                            onClick={() => appendTokenToFormula(key)}
                                            className="nb-code cursor-pointer hover:bg-amber-300 hover:text-black"
                                        >
                                            {key}
                                        </button>
                                    ))}
                                </div>

                                <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="text-xs font-bold opacity-75">Operadores:</span>
                                    {FORMULA_OPERATORS.map((op) => (
                                        <button
                                            key={op}
                                            type="button"
                                            onClick={() => appendTokenToFormula(op)}
                                            className="nb-code cursor-pointer px-2 hover:bg-sky-200 hover:text-black"
                                        >
                                            {op}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        ) : (
                            <p className="text-xs opacity-65">
                                Preencha o nome dos critérios acima para liberar os atalhos de variáveis aqui
                            </p>
                        )}

                        {errorMap.formula && <p className="text-xs font-bold text-rose-600">{errorMap.formula}</p>}
                    </section>

                    {/* 4. Banca de avaliadores */}
                    <section className="nb-card flex flex-col gap-3 p-5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                                <Users className="size-4" />
                                <h2 className="text-base font-black uppercase">4. Avaliadores vinculados</h2>
                            </div>

                            <div className="flex items-center gap-3">
                                <button
                                    type="button"
                                    onClick={reloadEvaluators}
                                    disabled={reloadingEvaluators}
                                    className="inline-flex cursor-pointer items-center gap-1 text-xs font-extrabold uppercase opacity-75 hover:opacity-100 disabled:opacity-40"
                                >
                                    <RefreshCw className={`size-3.5 ${reloadingEvaluators ? 'animate-spin' : ''}`} />
                                    Atualizar lista
                                </button>
                                <a
                                    href="/users"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-xs font-extrabold uppercase underline"
                                >
                                    Gerenciar usuários
                                    <ExternalLink className="size-3.5" />
                                </a>
                            </div>
                        </div>

                        {evaluators.length === 0 ? (
                            <div className="flex flex-col items-center justify-center gap-3 rounded-md border-2 border-dashed border-black/35 bg-[#fbf8f2] px-6 py-8 text-center dark:border-neutral-600 dark:bg-neutral-900/50">
                                <div className="flex size-10 items-center justify-center rounded-md border-2 border-black bg-sky-200 text-neutral-950 shadow-[2px_2px_0_0_#000]">
                                    <UserPlus className="size-5" />
                                </div>
                                <div className="space-y-1">
                                    <p className="text-sm font-extrabold">Nenhum avaliador cadastrado ainda</p>
                                    <p className="text-xs opacity-70">
                                        Cadastre ou promova usuários para o perfil de avaliador e clique em "Atualizar
                                        lista"
                                    </p>
                                </div>
                                <a
                                    href="/users"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="nb-btn nb-btn-info mt-1 text-xs"
                                >
                                    <UserPlus className="size-3.5" />
                                    Cadastrar avaliadores
                                    <ExternalLink className="size-3.5" />
                                </a>
                            </div>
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
                        <button
                            type="submit"
                            disabled={processing || hasInvalidScoreRange}
                            className="nb-btn nb-btn-primary disabled:opacity-50"
                        >
                            {processing ? 'Salvando...' : 'Salvar desafio'}
                        </button>
                    </div>
                </form>
            </div>
        </AppLayout>
    );
}