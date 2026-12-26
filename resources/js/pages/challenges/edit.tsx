import { ChallengeCriteriaSection } from '@/components/scorebench/challenge-form/challenge-criteria-section';
import { ChallengeDeliverySection } from '@/components/scorebench/challenge-form/challenge-delivery-section';
import { ChallengeDetailsSection } from '@/components/scorebench/challenge-form/challenge-details-section';
import { ChallengeFormulaSection } from '@/components/scorebench/challenge-form/challenge-formula-section';
import { ChallengeRulesSection } from '@/components/scorebench/challenge-form/challenge-rules-section';
import { type CriterionFormItem, type FormErrorMap } from '@/components/scorebench/challenge-form/types';
import { FormulaPill } from '@/components/scorebench/formula-pill';
import { ChallengeStatusBadge } from '@/components/scorebench/status-badge';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { type ChallengeDifficulty, type ChallengeStatus, type FileAttachment, type SelectOption, type SubmissionFormat } from '@/types/scorebench';
import { Head, Link, useForm } from '@inertiajs/react';
import { ArrowLeft, Lock, Megaphone, Users } from 'lucide-react';
import { type SubmitEvent, useState } from 'react';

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
    invitation_deadline: string | null;
    starter_url: string | null;
    briefing: FileAttachment | null;
    formula: string;
    passing_score: number | null;
    blind_review: boolean;
    divergence_threshold: number | null;
    evaluators_per_submission: number;
    confirmed_evaluators_count: number;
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
}

interface EditChallengeProps {
    challenge: EditableChallenge;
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
    invitation_deadline: string;
    starter_url: string;
    briefing: File | null;
    remove_briefing: boolean;
    formula: string;
    passing_score: string;
    blind_review: boolean;
    divergence_threshold: string;
    evaluators_per_submission: number;
    criteria: CriterionFormItem[];
    amendment_reason: string;
};

function isoToLocalDateTime(iso: string | null): string {
    if (!iso) {
        return '';
    }

    const parsed = new Date(iso);
    if (Number.isNaN(parsed.getTime())) {
        return iso.slice(0, 16);
    }

    const pad = (value: number): string => String(value).padStart(2, '0');

    return `${parsed.getFullYear()}-${pad(parsed.getMonth() + 1)}-${pad(parsed.getDate())}T${pad(parsed.getHours())}:${pad(parsed.getMinutes())}`;
}

function localDateTimeToIso(value: string): string | null {
    if (value.trim() === '') {
        return null;
    }

    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? value : parsed.toISOString();
}

function normalizeLanguageKey(languages: string[]): string {
    return [...new Set(languages.map((item) => item.trim()).filter(Boolean))].sort().join('|');
}

export default function ChallengesEdit({ challenge, difficultyOptions, submissionFormatOptions }: EditChallengeProps) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Desafios', href: '/challenges' },
        { title: challenge.title, href: `/challenges/${challenge.slug}` },
        { title: 'Editar', href: `/challenges/${challenge.slug}/edit` },
    ];

    const initialSubmissionFormat: SubmissionFormat = challenge.blind_review ? 'archive' : challenge.submission_format;
    const initialSubmissionDeadline = isoToLocalDateTime(challenge.submission_deadline);

    const { data, setData, post, processing, errors, transform } = useForm<EditChallengeFormData>({
        _method: 'put',
        title: challenge.title,
        description: challenge.description ?? '',
        track: challenge.track ?? '',
        difficulty: challenge.difficulty ?? '',
        allowed_languages: challenge.allowed_languages,
        submission_format: initialSubmissionFormat,
        submission_deadline: initialSubmissionDeadline,
        invitation_deadline: isoToLocalDateTime(challenge.invitation_deadline),
        starter_url: challenge.starter_url ?? '',
        briefing: null,
        remove_briefing: false,
        formula: challenge.formula,
        passing_score: challenge.passing_score !== null ? String(challenge.passing_score) : '',
        blind_review: challenge.blind_review,
        divergence_threshold: challenge.divergence_threshold !== null ? String(challenge.divergence_threshold) : '',
        evaluators_per_submission: challenge.evaluators_per_submission,
        criteria: challenge.criteria.map((item) => ({
            name: item.name,
            key: item.key,
            min_score: String(item.min_score),
            max_score: String(item.max_score),
            sort_order: item.sort_order,
        })),
        amendment_reason: '',
    });

    const [previousSubmissionFormat, setPreviousSubmissionFormat] = useState<SubmissionFormat | null>(null);

    const overriddenFormatLabel =
        previousSubmissionFormat !== null
            ? (submissionFormatOptions.find((option) => option.value === previousSubmissionFormat)?.label ?? previousSubmissionFormat)
            : null;

    const errorMap = errors as FormErrorMap;

    const validKeys = Array.from(
        new Set(data.criteria.map((criterion) => criterion.key.trim()).filter((key) => /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(key))),
    );

    const hasInvalidScoreRange =
        challenge.can_edit_structure &&
        data.criteria.some(
            (criterion) => criterion.min_score !== '' && criterion.max_score !== '' && Number(criterion.min_score) >= Number(criterion.max_score),
        );

    const changedPublicFields: string[] = [];
    if (!challenge.can_edit_structure) {
        if (data.title.trim() !== challenge.title.trim()) {
            changedPublicFields.push('Título');
        }
        if (data.description.trim() !== (challenge.description ?? '').trim()) {
            changedPublicFields.push('Descrição');
        }
        if (data.track.trim() !== (challenge.track ?? '').trim()) {
            changedPublicFields.push('Trilha');
        }
        if (data.difficulty !== (challenge.difficulty ?? '')) {
            changedPublicFields.push('Nível');
        }
        if (normalizeLanguageKey(data.allowed_languages) !== normalizeLanguageKey(challenge.allowed_languages)) {
            changedPublicFields.push('Linguagens permitidas');
        }
        if (data.submission_format !== initialSubmissionFormat) {
            changedPublicFields.push('Formato de entrega');
        }
        if (data.submission_deadline !== initialSubmissionDeadline) {
            changedPublicFields.push('Prazo de submissão');
        }
        if (data.starter_url.trim() !== (challenge.starter_url ?? '').trim()) {
            changedPublicFields.push('Repositório base');
        }
        if (data.briefing !== null || (data.remove_briefing && challenge.briefing !== null)) {
            changedPublicFields.push('Especificação (briefing)');
        }
    }

    const requiresAmendment = changedPublicFields.length > 0;

    function handleBlindReviewChange(checked: boolean): void {
        if (checked) {
            const currentFormat = data.submission_format;
            setPreviousSubmissionFormat(currentFormat !== 'archive' ? currentFormat : null);
            setData((prev) => ({
                ...prev,
                blind_review: true,
                submission_format: 'archive',
            }));
            return;
        }

        const formatToRestore = previousSubmissionFormat;
        setPreviousSubmissionFormat(null);
        setData((prev) => ({
            ...prev,
            blind_review: false,
            submission_format: formatToRestore ?? prev.submission_format,
        }));
    }

    function handleSubmit(event: SubmitEvent<HTMLFormElement>): void {
        event.preventDefault();
        transform((formData) => ({
            ...formData,
            submission_format: formData.blind_review ? 'archive' : formData.submission_format,
            submission_deadline: localDateTimeToIso(formData.submission_deadline),
            invitation_deadline: localDateTimeToIso(formData.invitation_deadline),
            divergence_threshold: formData.divergence_threshold === '' ? null : Number(formData.divergence_threshold),
            passing_score: challenge.can_edit_structure ? (formData.passing_score === '' ? null : Number(formData.passing_score)) : undefined,
            blind_review: challenge.can_edit_structure ? formData.blind_review : undefined,
            criteria: challenge.can_edit_structure
                ? formData.criteria.map((item) => ({
                      ...item,
                      min_score: item.min_score === '' ? 0 : Number(item.min_score),
                      max_score: item.max_score === '' ? 0 : Number(item.max_score),
                  }))
                : undefined,
            formula: challenge.can_edit_structure ? formData.formula : undefined,
            amendment_reason: requiresAmendment ? formData.amendment_reason : undefined,
        }));
        post(`/challenges/${challenge.slug}`);
    }

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`Editar — ${challenge.title}`} />

            <div className="mx-auto flex w-full max-w-4xl flex-col gap-5 p-4 md:p-6">
                <Link href={`/challenges/${challenge.slug}`} className="nb-back-link">
                    <ArrowLeft className="size-3.5" />
                    Voltar ao desafio
                </Link>

                <div className="nb-card overflow-hidden p-0">
                    <div className="nb-topbar">
                        <span className="font-mono text-[11px] font-black tracking-widest uppercase opacity-75">SCOREBENCH // EDITAR DESAFIO</span>
                        <span className="font-mono text-[11px] font-bold opacity-60">/{challenge.slug}/edit</span>
                    </div>

                    <div className="space-y-1.5 p-5">
                        <div className="flex items-center gap-2">
                            <ChallengeStatusBadge status={challenge.status} label={challenge.status_label} />
                        </div>
                        <h1 className="text-2xl font-black tracking-tight sm:text-3xl">Editar desafio</h1>
                        <p className="text-sm opacity-80">
                            {challenge.can_edit_structure
                                ? 'Enquanto o desafio estiver em rascunho, todos os campos — incluindo critérios, fórmula, nota de corte e avaliação cega — podem ser alterados'
                                : 'Alterações em campos públicos do edital (como prazo, descrição ou briefing) publicam uma retificação oficial e notificam inscritos e banca'}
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
                        blindReview={data.blind_review}
                        submissionDeadline={data.submission_deadline}
                        invitationDeadline={data.invitation_deadline}
                        starterUrl={data.starter_url}
                        briefing={data.briefing}
                        existingBriefing={challenge.briefing}
                        removeBriefing={data.remove_briefing}
                        evaluatorsPerSubmission={data.evaluators_per_submission}
                        submissionFormatOptions={submissionFormatOptions}
                        errors={errorMap}
                        onSubmissionFormatChange={(value) => setData('submission_format', value)}
                        onSubmissionDeadlineChange={(value) => setData('submission_deadline', value)}
                        onInvitationDeadlineChange={(value) => setData('invitation_deadline', value)}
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
                                <h2 className="text-base font-black uppercase">3 & 4. Critérios e fórmula (bloqueados)</h2>
                            </div>

                            <p className="text-xs opacity-75">
                                Para preservar a consistência das submissões e avaliações em andamento, critérios e fórmula só podem ser alterados
                                enquanto o desafio está em rascunho
                            </p>

                            <div className="flex flex-wrap items-center gap-2">
                                <span className="text-xs font-extrabold uppercase opacity-75">Fórmula:</span>
                                <FormulaPill formula={challenge.formula} />
                            </div>

                            <div className="flex flex-wrap gap-2">
                                {challenge.criteria.map((criterion, index) => (
                                    <span key={criterion.key} className="nb-card-muted inline-flex items-center gap-2 px-3 py-1.5 text-xs font-bold">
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

                    <ChallengeRulesSection
                        passingScore={data.passing_score}
                        blindReview={data.blind_review}
                        divergenceThreshold={data.divergence_threshold}
                        overriddenFormatLabel={overriddenFormatLabel}
                        canEditStructure={challenge.can_edit_structure}
                        errors={errorMap}
                        onPassingScoreChange={(value) => setData('passing_score', value)}
                        onBlindReviewChange={handleBlindReviewChange}
                        onDivergenceThresholdChange={(value) => setData('divergence_threshold', value)}
                    />

                    <section className="nb-card flex flex-wrap items-center justify-between gap-3 p-5">
                        <div className="space-y-1">
                            <div className="flex items-center gap-2">
                                <Users className="size-4" />
                                <h2 className="text-base font-black uppercase">Banca avaliadora</h2>
                            </div>
                            <p className="text-xs opacity-75">
                                Atualmente há <strong>{challenge.confirmed_evaluators_count}</strong> avaliador(es) confirmado(s) — gerencie novos
                                convites na aba <strong>Banca e convites</strong> do desafio
                            </p>
                        </div>

                        <Link href={`/challenges/${challenge.slug}`} className="nb-btn nb-btn-secondary text-xs">
                            Ir para convites
                        </Link>
                    </section>

                    {requiresAmendment && (
                        <section className="nb-card flex flex-col gap-3 bg-amber-100 p-5 text-neutral-950">
                            <div className="flex items-center gap-2">
                                <Megaphone className="size-4" />
                                <h2 className="text-base font-black uppercase">Publicar retificação do edital</h2>
                            </div>

                            <p className="text-xs leading-relaxed font-semibold">
                                Você alterou campos públicos de um desafio já publicado - ao salvar, uma retificação numerada será registrada com o
                                comparativo automático e enviada por e-mail e no painel para a banca confirmada e os candidatos participantes
                            </p>

                            <div className="flex flex-wrap gap-1.5">
                                {changedPublicFields.map((label) => (
                                    <span key={label} className="nb-badge bg-white text-neutral-950">
                                        {label}
                                    </span>
                                ))}
                            </div>

                            <div className="flex flex-col gap-1">
                                <label htmlFor="amendment-reason" className="text-xs font-extrabold uppercase">
                                    Justificativa da retificação <span className="text-rose-600">*</span>
                                </label>
                                <textarea
                                    id="amendment-reason"
                                    rows={3}
                                    className="nb-input bg-white text-neutral-950"
                                    value={data.amendment_reason}
                                    onChange={(e) => setData('amendment_reason', e.target.value)}
                                    placeholder="Ex.: Prazo de envio prorrogado em 48 horas devido à atualização da documentação técnica"
                                    required
                                />
                                {errorMap.amendment_reason && <p className="text-xs font-bold text-rose-700">{errorMap.amendment_reason}</p>}
                            </div>
                        </section>
                    )}

                    <div className="flex items-center justify-end gap-3">
                        <Link href={`/challenges/${challenge.slug}`} className="nb-btn nb-btn-secondary">
                            Cancelar
                        </Link>
                        <button
                            type="submit"
                            disabled={processing || hasInvalidScoreRange || (requiresAmendment && data.amendment_reason.trim() === '')}
                            className="nb-btn nb-btn-primary disabled:opacity-50"
                        >
                            {processing ? 'Salvando...' : requiresAmendment ? 'Salvar e publicar retificação' : 'Salvar alterações'}
                        </button>
                    </div>
                </form>
            </div>
        </AppLayout>
    );
}
