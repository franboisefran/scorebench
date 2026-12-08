import { formatFileSize } from '@/lib/scorebench';
import {
    type ChallengeStatus,
    type FileAttachment,
    type SelectOption,
    type StatusOption,
    type SubmissionFormat,
} from '@/types/scorebench';
import { AlertTriangle, CalendarClock, Download, Paperclip, RotateCcw, Trash2, Upload } from 'lucide-react';
import { useRef } from 'react';
import { type FormErrorMap } from './types';

interface ChallengeDeliverySectionProps {
    submissionFormat: SubmissionFormat;
    submissionDeadline: string;
    starterUrl: string;
    briefing: File | null;
    existingBriefing?: FileAttachment | null;
    removeBriefing?: boolean;
    evaluatorsPerSubmission: number;
    status: ChallengeStatus;
    selectedEvaluatorsCount: number;
    submissionFormatOptions: SelectOption<SubmissionFormat>[];
    availableStatuses?: StatusOption[];
    errors: FormErrorMap;
    onSubmissionFormatChange: (value: SubmissionFormat) => void;
    onSubmissionDeadlineChange: (value: string) => void;
    onStarterUrlChange: (value: string) => void;
    onBriefingChange: (file: File | null) => void;
    onRemoveBriefingChange?: (remove: boolean) => void;
    onEvaluatorsPerSubmissionChange: (value: number) => void;
    onStatusChange?: (value: ChallengeStatus) => void;
}

export function ChallengeDeliverySection({
    submissionFormat,
    submissionDeadline,
    starterUrl,
    briefing,
    existingBriefing = null,
    removeBriefing = false,
    evaluatorsPerSubmission,
    status,
    selectedEvaluatorsCount,
    submissionFormatOptions,
    availableStatuses,
    errors,
    onSubmissionFormatChange,
    onSubmissionDeadlineChange,
    onStarterUrlChange,
    onBriefingChange,
    onRemoveBriefingChange,
    onEvaluatorsPerSubmissionChange,
    onStatusChange,
}: ChallengeDeliverySectionProps) {
    const briefingInputRef = useRef<HTMLInputElement>(null);

    const hasInsufficientEvaluators = status !== 'draft' && selectedEvaluatorsCount < evaluatorsPerSubmission;
    const showStatusSelect = Boolean(availableStatuses && onStatusChange);
    const showingExistingBriefing = briefing === null && existingBriefing !== null && !removeBriefing;

    function clearNewBriefing(): void {
        onBriefingChange(null);
        if (briefingInputRef.current) {
            briefingInputRef.current.value = '';
        }
    }

    function handleFileSelect(file: File | null): void {
        onBriefingChange(file);
        if (file !== null && onRemoveBriefingChange) {
            onRemoveBriefingChange(false);
        }
    }

    return (
        <section className="nb-card flex flex-col gap-4 p-5">
            <div className="flex items-center gap-2">
                <CalendarClock className="size-4" />
                <h2 className="text-base font-black uppercase">2. Entrega, prazo e material de apoio</h2>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                    <label htmlFor="submission_format" className="text-xs font-extrabold uppercase">
                        Formato de entrega <span className="text-rose-600">*</span>
                    </label>
                    <select
                        id="submission_format"
                        className="nb-input"
                        value={submissionFormat}
                        onChange={(e) => onSubmissionFormatChange(e.target.value as SubmissionFormat)}
                    >
                        {submissionFormatOptions.map((option) => (
                            <option key={option.value} value={option.value}>
                                {option.label}
                            </option>
                        ))}
                    </select>
                    {errors.submission_format && (
                        <p className="text-xs font-bold text-rose-600">{errors.submission_format}</p>
                    )}
                </div>

                <div className="flex flex-col gap-1.5">
                    <label htmlFor="submission_deadline" className="text-xs font-extrabold uppercase">
                        Prazo de submissão <span className="font-semibold normal-case opacity-60">(opcional)</span>
                    </label>
                    <input
                        id="submission_deadline"
                        type="datetime-local"
                        className="nb-input"
                        value={submissionDeadline}
                        onChange={(e) => onSubmissionDeadlineChange(e.target.value)}
                    />
                    {errors.submission_deadline && (
                        <p className="text-xs font-bold text-rose-600">{errors.submission_deadline}</p>
                    )}
                </div>
            </div>

            <div className="flex flex-col gap-1.5">
                <label htmlFor="starter_url" className="text-xs font-extrabold uppercase">
                    Repositório base/Material externo{' '}
                    <span className="font-semibold normal-case opacity-60">(opcional)</span>
                </label>
                <input
                    id="starter_url"
                    type="url"
                    className="nb-input"
                    value={starterUrl}
                    onChange={(e) => onStarterUrlChange(e.target.value)}
                    placeholder="https://github.com/organizacao/template-desafio"
                />
                {errors.starter_url && <p className="text-xs font-bold text-rose-600">{errors.starter_url}</p>}
            </div>

            <div className="flex flex-col gap-1.5">
                <label htmlFor="briefing" className="text-xs font-extrabold uppercase">
                    Especificação técnica{' '}
                    <span className="font-semibold normal-case opacity-60">(.pdf ou .md até 10 MB)</span>
                </label>

                {briefing ? (
                    <div className="nb-card-muted flex items-center justify-between gap-3 px-3.5 py-2.5">
                        <div className="flex min-w-0 items-center gap-2.5">
                            <Paperclip className="size-4 shrink-0" />
                            <div className="min-w-0">
                                <p className="truncate text-sm font-bold">{briefing.name}</p>
                                <p className="font-mono text-[11px] opacity-70">
                                    Novo arquivo • {formatFileSize(briefing.size)}
                                </p>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={clearNewBriefing}
                            className="nb-btn nb-btn-danger px-2.5 py-1 text-xs"
                        >
                            <Trash2 className="size-3.5" />
                            Remover
                        </button>
                    </div>
                ) : showingExistingBriefing ? (
                    <div className="nb-card-muted flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5">
                        <div className="flex min-w-0 items-center gap-2.5">
                            <Paperclip className="size-4 shrink-0" />
                            <div className="min-w-0">
                                <a
                                    href={existingBriefing.download_url}
                                    className="inline-flex items-center gap-1.5 truncate text-sm font-bold underline"
                                >
                                    <Download className="size-3.5 shrink-0" />
                                    <span className="truncate">{existingBriefing.name}</span>
                                </a>
                                <p className="font-mono text-[11px] opacity-70">
                                    Arquivo atual
                                    {formatFileSize(existingBriefing.size)
                                        ? ` • ${formatFileSize(existingBriefing.size)}`
                                        : ''}
                                </p>
                            </div>
                        </div>
                        <div className="flex items-center gap-2">
                            <label
                                htmlFor="briefing"
                                className="nb-btn nb-btn-secondary cursor-pointer px-2.5 py-1 text-xs"
                            >
                                <Upload className="size-3.5" />
                                Substituir
                            </label>
                            {onRemoveBriefingChange && (
                                <button
                                    type="button"
                                    onClick={() => onRemoveBriefingChange(true)}
                                    className="nb-btn nb-btn-danger px-2.5 py-1 text-xs"
                                >
                                    <Trash2 className="size-3.5" />
                                    Remover
                                </button>
                            )}
                        </div>
                    </div>
                ) : (
                    <div className="flex flex-col gap-2">
                        <label
                            htmlFor="briefing"
                            className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-md border-2 border-dashed border-black/35 bg-[#fbf8f2] px-4 py-5 text-center transition-colors hover:border-black dark:border-neutral-600 dark:bg-neutral-900/50"
                        >
                            <Upload className="size-5 opacity-75" />
                            <span className="text-xs font-extrabold">
                                Clique para anexar o PDF ou Markdown com os requisitos completos
                            </span>
                            <span className="text-[11px] opacity-65">
                                Apenas usuários autenticados com acesso ao desafio poderão baixar
                            </span>
                        </label>

                        {existingBriefing && removeBriefing && onRemoveBriefingChange && (
                            <div className="flex items-center justify-between gap-2 rounded-sm border border-black/25 bg-amber-100/80 px-3 py-1.5 text-xs text-neutral-950">
                                <span className="font-semibold">
                                    O arquivo atual (<strong>{existingBriefing.name}</strong>) será removido ao salvar
                                </span>
                                <button
                                    type="button"
                                    onClick={() => onRemoveBriefingChange(false)}
                                    className="inline-flex shrink-0 cursor-pointer items-center gap-1 font-extrabold uppercase underline"
                                >
                                    <RotateCcw className="size-3" />
                                    Manter atual
                                </button>
                            </div>
                        )}
                    </div>
                )}

                <input
                    ref={briefingInputRef}
                    id="briefing"
                    type="file"
                    accept=".pdf,.md,application/pdf,text/markdown"
                    className="hidden"
                    onChange={(e) => handleFileSelect(e.target.files?.[0] ?? null)}
                />
                {errors.briefing && <p className="text-xs font-bold text-rose-600">{errors.briefing}</p>}
            </div>

            <div
                className={`grid gap-4 border-t border-black/15 pt-4 dark:border-white/15 ${
                    showStatusSelect ? 'sm:grid-cols-2' : 'sm:grid-cols-1'
                }`}
            >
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
                        value={evaluatorsPerSubmission}
                        onKeyDown={(e) => {
                            if (['-', '+', 'e', 'E', '.', ','].includes(e.key)) {
                                e.preventDefault();
                            }
                        }}
                        onChange={(e) => onEvaluatorsPerSubmissionChange(Number(e.target.value))}
                        required
                    />
                    {errors.evaluators_per_submission && (
                        <p className="text-xs font-bold text-rose-600">{errors.evaluators_per_submission}</p>
                    )}
                </div>

                {showStatusSelect && availableStatuses && onStatusChange && (
                    <div className="flex flex-col gap-1.5">
                        <label htmlFor="status" className="text-xs font-extrabold uppercase">
                            Status inicial <span className="text-rose-600">*</span>
                        </label>
                        <select
                            id="status"
                            className="nb-input"
                            value={status}
                            onChange={(e) => onStatusChange(e.target.value as ChallengeStatus)}
                        >
                            {availableStatuses.map((option) => (
                                <option key={option.value} value={option.value}>
                                    {option.label}
                                </option>
                            ))}
                        </select>
                        {errors.status && <p className="text-xs font-bold text-rose-600">{errors.status}</p>}
                    </div>
                )}
            </div>

            {hasInsufficientEvaluators && (
                <div className="flex items-start gap-2.5 rounded-md border-2 border-black bg-amber-100 p-3 text-xs text-neutral-950 dark:bg-amber-950/50 dark:text-amber-100">
                    <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                    <p className="font-semibold">
                        Você selecionou um status ativo com apenas <strong>{selectedEvaluatorsCount}</strong>{' '}
                        avaliador(es) vinculado(s), mas pediu <strong>{evaluatorsPerSubmission}</strong> por submissão.
                        Você ainda pode salvar, mas precisará vincular mais avaliadores antes de distribuir as notas.
                    </p>
                </div>
            )}
        </section>
    );
}