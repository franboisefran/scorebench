import { ChallengeCriteriaSection } from '@/components/scorebench/challenge-form/challenge-criteria-section';
import { ChallengeDeliverySection } from '@/components/scorebench/challenge-form/challenge-delivery-section';
import { ChallengeDetailsSection } from '@/components/scorebench/challenge-form/challenge-details-section';
import { ChallengeFormulaSection } from '@/components/scorebench/challenge-form/challenge-formula-section';
import { ChallengeRulesSection } from '@/components/scorebench/challenge-form/challenge-rules-section';
import { type ChallengeFormData, type FormErrorMap } from '@/components/scorebench/challenge-form/types';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { type ChallengeDifficulty, type SelectOption, type SubmissionFormat } from '@/types/scorebench';
import { Head, Link, useForm } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';
import { type SubmitEvent } from 'react';

interface CreateChallengeProps {
    difficultyOptions: SelectOption<ChallengeDifficulty>[];
    submissionFormatOptions: SelectOption<SubmissionFormat>[];
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Desafios', href: '/challenges' },
    { title: 'Novo desafio', href: '/challenges/create' },
];

function localDateTimeToIso(value: string): string | null {
    if (value.trim() === '') {
        return null;
    }

    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? value : parsed.toISOString();
}

export default function ChallengesCreate({ difficultyOptions, submissionFormatOptions }: CreateChallengeProps) {
    const { data, setData, post, processing, errors, transform } = useForm<ChallengeFormData>({
        title: '',
        description: '',
        track: '',
        difficulty: '',
        allowed_languages: [],
        submission_format: 'both',
        submission_deadline: '',
        invitation_deadline: '',
        starter_url: '',
        briefing: null,
        formula: '',
        passing_score: '',
        blind_review: false,
        divergence_threshold: '',
        evaluators_per_submission: 2,
        criteria: [
            { name: '', key: '', min_score: '0', max_score: '10', sort_order: 1 },
            { name: '', key: '', min_score: '0', max_score: '10', sort_order: 2 },
        ],
        evaluator_ids: [],
        external_invitations: [],
    });

    const errorMap = errors as FormErrorMap;

    const validKeys = Array.from(
        new Set(data.criteria.map((criterion) => criterion.key.trim()).filter((key) => /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(key))),
    );

    const hasInvalidScoreRange = data.criteria.some(
        (criterion) => criterion.min_score !== '' && criterion.max_score !== '' && Number(criterion.min_score) >= Number(criterion.max_score),
    );

    function handleSubmit(event: SubmitEvent<HTMLFormElement>): void {
        event.preventDefault();
        transform((formData) => ({
            ...formData,
            submission_deadline: localDateTimeToIso(formData.submission_deadline),
            invitation_deadline: localDateTimeToIso(formData.invitation_deadline),
            passing_score: formData.passing_score === '' ? null : Number(formData.passing_score),
            divergence_threshold: formData.divergence_threshold === '' ? null : Number(formData.divergence_threshold),
            criteria: formData.criteria.map((item) => ({
                ...item,
                min_score: item.min_score === '' ? 0 : Number(item.min_score),
                max_score: item.max_score === '' ? 0 : Number(item.max_score),
            })),
        }));
        post('/challenges');
    }

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Novo desafio" />

            <div className="mx-auto flex w-full max-w-4xl flex-col gap-5 p-4 md:p-6">
                <Link href="/challenges" className="nb-back-link">
                    <ArrowLeft className="size-3.5" />
                    Voltar para desafios
                </Link>

                <div className="nb-card overflow-hidden p-0">
                    <div className="nb-topbar">
                        <span className="font-mono text-[11px] font-black tracking-widest uppercase opacity-75">SCOREBENCH // NOVO DESAFIO</span>
                        <span className="font-mono text-[11px] font-bold opacity-60">/challenges/create</span>
                    </div>

                    <div className="p-5">
                        <h1 className="text-2xl font-black tracking-tight sm:text-3xl">Criar desafio</h1>
                        <p className="mt-1 text-sm opacity-80">
                            Configure o escopo técnico, prazos, critérios, fórmula e regras — depois convide a banca direto no painel do desafio
                        </p>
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
                        invitationDeadline={data.invitation_deadline}
                        starterUrl={data.starter_url}
                        briefing={data.briefing}
                        evaluatorsPerSubmission={data.evaluators_per_submission}
                        submissionFormatOptions={submissionFormatOptions}
                        isCreateMode
                        errors={errorMap}
                        onSubmissionFormatChange={(value) => setData('submission_format', value)}
                        onSubmissionDeadlineChange={(value) => setData('submission_deadline', value)}
                        onInvitationDeadlineChange={(value) => setData('invitation_deadline', value)}
                        onStarterUrlChange={(value) => setData('starter_url', value)}
                        onBriefingChange={(file) => setData('briefing', file)}
                        onEvaluatorsPerSubmissionChange={(value) => setData('evaluators_per_submission', value)}
                    />

                    <ChallengeCriteriaSection criteria={data.criteria} errors={errorMap} onChange={(criteria) => setData('criteria', criteria)} />

                    <ChallengeFormulaSection
                        formula={data.formula}
                        validKeys={validKeys}
                        error={errorMap.formula}
                        onChange={(formula) => setData('formula', formula)}
                    />

                    <ChallengeRulesSection
                        passingScore={data.passing_score}
                        blindReview={data.blind_review}
                        divergenceThreshold={data.divergence_threshold}
                        errors={errorMap}
                        onPassingScoreChange={(value) => setData('passing_score', value)}
                        onBlindReviewChange={(value) => setData('blind_review', value)}
                        onDivergenceThresholdChange={(value) => setData('divergence_threshold', value)}
                    />

                    <div className="flex items-center justify-end gap-3">
                        <Link href="/challenges" className="nb-btn nb-btn-secondary">
                            Cancelar
                        </Link>
                        <button type="submit" disabled={processing || hasInvalidScoreRange} className="nb-btn nb-btn-primary disabled:opacity-50">
                            {processing ? 'Salvando...' : 'Criar rascunho'}
                        </button>
                    </div>
                </form>
            </div>
        </AppLayout>
    );
}
