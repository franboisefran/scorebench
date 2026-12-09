import { ChallengeCriteriaSection } from '@/components/scorebench/challenge-form/challenge-criteria-section';
import { ChallengeDeliverySection } from '@/components/scorebench/challenge-form/challenge-delivery-section';
import { ChallengeDetailsSection } from '@/components/scorebench/challenge-form/challenge-details-section';
import { ChallengeEvaluatorsSection } from '@/components/scorebench/challenge-form/challenge-evaluators-section';
import { ChallengeFormulaSection } from '@/components/scorebench/challenge-form/challenge-formula-section';
import { type CriterionFormItem, type FormErrorMap } from '@/components/scorebench/challenge-form/types';
import { FormulaPill } from '@/components/scorebench/formula-pill';
import { ChallengeStatusBadge } from '@/components/scorebench/status-badge';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import {
    type ChallengeDifficulty,
    type ChallengeStatus,
    type EvaluatorSummary,
    type FileAttachment,
    type SelectOption,
    type SubmissionFormat,
} from '@/types/scorebench';
import { Head, Link, useForm } from '@inertiajs/react';
import { ArrowLeft, Lock } from 'lucide-react';
import { type SubmitEvent } from 'react';

interface EditableChallenge {
    id: number;
    title: string;
    slug: string;
    description: string | null;
    track: string | null;
    difficulty: ChallengeDifficulty | null;
    allowed_languages: string[];
    submission_format: SubmissionFormat;
    submission_deadline: string | null;
    starter_url: string | null;
    briefing: FileAttachment | null;
    formula: string;
    evaluators_per_submission: number;
    status: ChallengeStatus;
    status_label: string;
    can_edit_structure: boolean;
    criteria: Array<{
        name: string;
        key: string;
        min_score: number;
        max_score: number;
        sort_order: number;
    }>;
    evaluator_ids: number[];
}

interface EditChallengeProps {
    challenge: EditableChallenge;
    evaluators: EvaluatorSummary[];
    difficultyOptions: SelectOption<ChallengeDifficulty>[];
    submissionFormatOptions: SelectOption<SubmissionFormat>[];
}

type EditChallengeFormData = {
    _method: 'put';
    title: string;
    description: string;
    track: string;
    difficulty: ChallengeDifficulty | '';
    allowed_languages: string[];
    submission_format: SubmissionFormat;
    submission_deadline: string;
    starter_url: string;
    briefing: File | null;
    remove_briefing: boolean;
    formula: string;
    evaluators_per_submission: number;
    criteria: CriterionFormItem[];
    evaluator_ids: number[];
};

export default function ChallengesEdit({
    challenge,
    evaluators,
    difficultyOptions,
    submissionFormatOptions,
}: EditChallengeProps) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Desafios', href: '/challenges' },
        { title: challenge.title, href: `/challenges/${challenge.slug}` },
        { title: 'Editar', href: `/challenges/${challenge.slug}/edit` },
    ];

    const { data, setData, post, processing, errors, transform } = useForm<EditChallengeFormData>({
        _method: 'put',
        title: challenge.title,
        description: challenge.description ?? '',
        track: challenge.track ?? '',
        difficulty: challenge.difficulty ?? '',
        allowed_languages: challenge.allowed_languages,
        submission_format: challenge.submission_format,
        submission_deadline: challenge.submission_deadline ?? '',
        starter_url: challenge.starter_url ?? '',
        briefing: null,
        remove_briefing: false,
        formula: challenge.formula,
        evaluators_per_submission: challenge.evaluators_per_submission,
        criteria: challenge.criteria.map((item) => ({
            name: item.name,
            key: item.key,
            min_score: String(item.min_score),
            max_score: String(item.max_score),
            sort_order: item.sort_order,
        })),
        evaluator_ids: challenge.evaluator_ids,
    });

    const errorMap = errors as FormErrorMap;

    const validKeys = Array.from(
        new Set(
            data.criteria
                .map((criterion) => criterion.key.trim())
                .filter((key) => /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(key)),
        ),
    );

    const hasInvalidScoreRange =
        challenge.can_edit_structure &&
        data.criteria.some(
            (criterion) =>
                criterion.min_score !== '' &&
                criterion.max_score !== '' &&
                Number(criterion.min_score) >= Number(criterion.max_score),
        );

    function toggleEvaluator(evaluatorId: number): void {
        const exists = data.evaluator_ids.includes(evaluatorId);
        setData(
            'evaluator_ids',
            exists ? data.evaluator_ids.filter((id) => id !== evaluatorId) : [...data.evaluator_ids, evaluatorId],
        );
    }

    function handleSubmit(event: SubmitEvent<HTMLFormElement>): void {
        event.preventDefault();
        transform((formData) => ({
            ...formData,
            criteria: challenge.can_edit_structure
                ? formData.criteria.map((item) => ({
                      ...item,
                      min_score: item.min_score === '' ? 0 : Number(item.min_score),
                      max_score: item.max_score === '' ? 0 : Number(item.max_score),
                  }))
                : undefined,
            formula: challenge.can_edit_structure ? formData.formula : undefined,
        }));
        post(`/challenges/${challenge.slug}`);
    }

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`Editar — ${challenge.title}`} />

            <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 p-4 md:p-6">
                <div className="nb-card overflow-hidden p-0">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-black bg-[#fbf8f2] px-5 py-2 dark:border-neutral-700 dark:bg-neutral-900">
                        <span className="font-mono text-[11px] font-black tracking-widest uppercase opacity-75">
                            SCOREBENCH // EDITAR DESAFIO
                        </span>
                        <span className="font-mono text-[11px] font-bold opacity-60">/{challenge.slug}/edit</span>
                    </div>

                    <div className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                        <div className="space-y-1.5">
                            <div className="flex items-center gap-2">
                                <ChallengeStatusBadge status={challenge.status} label={challenge.status_label} />
                            </div>
                            <h1 className="text-2xl font-black tracking-tight sm:text-3xl">Editar desafio</h1>
                            <p className="text-sm opacity-80">
                                {challenge.can_edit_structure
                                    ? 'Enquanto o desafio estiver em rascunho, todos os campos — incluindo critérios e fórmula — podem ser alterados'
                                    : 'Atualize detalhes, prazo, material de apoio e banca avaliadora (critérios e fórmula ficam travados após a publicação)'}
                            </p>
                        </div>

                        <Link href={`/challenges/${challenge.slug}`} className="nb-btn nb-btn-secondary shrink-0">
                            <ArrowLeft className="size-4" />
                            Voltar
                        </Link>
                    </div>
                </div>

                <form onSubmit={handleSubmit} className="flex flex-col gap-6">
                    <ChallengeDetailsSection
                        title={data.title}
                        description={data.description}
                        track={data.track}
                        difficulty={data.difficulty}
                        allowedLanguages={data.allowed_languages}
                        difficultyOptions={difficultyOptions}
                        errors={errorMap}
                        onTitleChange={(value) => setData('title', value)}
                        onDescriptionChange={(value) => setData('description', value)}
                        onTrackChange={(value) => setData('track', value)}
                        onDifficultyChange={(value) => setData('difficulty', value)}
                        onAllowedLanguagesChange={(value) => setData('allowed_languages', value)}
                    />

                    <ChallengeDeliverySection
                        submissionFormat={data.submission_format}
                        submissionDeadline={data.submission_deadline}
                        starterUrl={data.starter_url}
                        briefing={data.briefing}
                        existingBriefing={challenge.briefing}
                        removeBriefing={data.remove_briefing}
                        evaluatorsPerSubmission={data.evaluators_per_submission}
                        status={challenge.status}
                        selectedEvaluatorsCount={data.evaluator_ids.length}
                        submissionFormatOptions={submissionFormatOptions}
                        errors={errorMap}
                        onSubmissionFormatChange={(value) => setData('submission_format', value)}
                        onSubmissionDeadlineChange={(value) => setData('submission_deadline', value)}
                        onStarterUrlChange={(value) => setData('starter_url', value)}
                        onBriefingChange={(file) => setData('briefing', file)}
                        onRemoveBriefingChange={(remove) => setData('remove_briefing', remove)}
                        onEvaluatorsPerSubmissionChange={(value) => setData('evaluators_per_submission', value)}
                    />

                    {challenge.can_edit_structure ? (
                        <>
                            <ChallengeCriteriaSection
                                criteria={data.criteria}
                                errors={errorMap}
                                onChange={(criteria) => setData('criteria', criteria)}
                            />

                            <ChallengeFormulaSection
                                formula={data.formula}
                                validKeys={validKeys}
                                error={errorMap.formula}
                                onChange={(formula) => setData('formula', formula)}
                            />
                        </>
                    ) : (
                        <section className="nb-card flex flex-col gap-4 p-5">
                            <div className="flex items-center gap-2">
                                <Lock className="size-4" />
                                <h2 className="text-base font-black uppercase">
                                    3 & 4. Critérios e fórmula (bloqueados)
                                </h2>
                            </div>

                            <p className="text-xs opacity-75">
                                Para preservar a consistência das submissões e avaliações em andamento, critérios e
                                fórmula só podem ser alterados enquanto o desafio está em rascunho
                            </p>

                            <div className="flex flex-wrap items-center gap-2">
                                <span className="text-xs font-extrabold uppercase opacity-75">Fórmula:</span>
                                <FormulaPill formula={challenge.formula} />
                            </div>

                            <div className="flex flex-wrap gap-2">
                                {challenge.criteria.map((criterion, index) => (
                                    <span
                                        key={criterion.key}
                                        className="nb-card-muted inline-flex items-center gap-2 px-3 py-1.5 text-xs font-bold"
                                    >
                                        <span className="font-mono font-black">#{index + 1}</span>
                                        <span>{criterion.name}</span>
                                        <span className="nb-code">{criterion.key}</span>
                                        <span className="font-mono opacity-75">
                                            ({criterion.min_score}–{criterion.max_score})
                                        </span>
                                    </span>
                                ))}
                            </div>
                        </section>
                    )}

                    <ChallengeEvaluatorsSection
                        evaluators={evaluators}
                        selectedIds={data.evaluator_ids}
                        onToggle={toggleEvaluator}
                    />

                    <div className="flex items-center justify-end gap-3">
                        <Link href={`/challenges/${challenge.slug}`} className="nb-btn nb-btn-secondary">
                            Cancelar
                        </Link>
                        <button
                            type="submit"
                            disabled={processing || hasInvalidScoreRange}
                            className="nb-btn nb-btn-primary disabled:opacity-50"
                        >
                            {processing ? 'Salvando...' : 'Salvar alterações'}
                        </button>
                    </div>
                </form>
            </div>
        </AppLayout>
    );
}