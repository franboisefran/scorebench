import { AlertTriangle, ArrowUp, EyeOff, Lock, Scale } from 'lucide-react';
import { type FormErrorMap } from './types';

interface ChallengeRulesSectionProps {
    passingScore: string;
    blindReview: boolean;
    divergenceThreshold: string;
    overriddenFormatLabel?: string | null;
    canEditStructure?: boolean;
    errors: FormErrorMap;
    onPassingScoreChange: (value: string) => void;
    onBlindReviewChange: (value: boolean) => void;
    onDivergenceThresholdChange: (value: string) => void;
}

const MAX_RULE_VALUE = 10000;

function sanitizeDecimalInput(raw: string): string {
    const cleaned = raw.replace(',', '.').replace(/[^0-9.]/g, '');
    if (cleaned === '') {
        return '';
    }

    const [intPart, ...rest] = cleaned.split('.');
    const normalized = rest.length > 0 ? `${intPart}.${rest.join('').slice(0, 2)}` : intPart;
    const numeric = Number(normalized);

    if (Number.isNaN(numeric)) {
        return '';
    }

    if (numeric > MAX_RULE_VALUE) {
        return String(MAX_RULE_VALUE);
    }

    return normalized;
}

export function ChallengeRulesSection({
    passingScore,
    blindReview,
    divergenceThreshold,
    overriddenFormatLabel = null,
    canEditStructure = true,
    errors,
    onPassingScoreChange,
    onBlindReviewChange,
    onDivergenceThresholdChange,
}: ChallengeRulesSectionProps) {
    function handleJumpToSubmissionFormat(): void {
        document.getElementById('submission_format')?.scrollIntoView({
            behavior: 'smooth',
            block: 'center',
        });
    }

    return (
        <section className="nb-card flex flex-col gap-4 p-5">
            <div>
                <div className="flex items-center gap-2">
                    <Scale className="size-4" />
                    <h2 className="text-base font-black uppercase">5. Regras de classificação e integridade</h2>
                </div>
                <p className="mt-0.5 text-xs opacity-75">
                    Configure nota de corte, avaliação cega (blind review) e alerta de divergência entre avaliadores
                </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                    <label htmlFor="passing_score" className="text-xs font-extrabold uppercase">
                        Nota de corte <span className="font-semibold normal-case opacity-60">(opcional)</span>
                    </label>
                    <input
                        id="passing_score"
                        type="text"
                        inputMode="decimal"
                        maxLength={8}
                        disabled={!canEditStructure}
                        className="nb-input font-mono disabled:opacity-60"
                        value={passingScore}
                        onChange={(e) => onPassingScoreChange(sanitizeDecimalInput(e.target.value))}
                        placeholder="Ex.: 7.00"
                    />
                    <p className="text-[11px] opacity-65">
                        {canEditStructure
                            ? 'Submissões com nota final igual ou superior recebem o selo "Aprovado" no ranking e no PDF'
                            : 'Travada após a abertura do desafio para manter a isonomia'}
                    </p>
                    {errors.passing_score && <p className="text-xs font-bold text-rose-600">{errors.passing_score}</p>}
                </div>

                <div className="flex flex-col gap-1.5">
                    <label htmlFor="divergence_threshold" className="text-xs font-extrabold uppercase">
                        Limiar de divergência <span className="font-semibold normal-case opacity-60">(opcional)</span>
                    </label>
                    <input
                        id="divergence_threshold"
                        type="text"
                        inputMode="decimal"
                        maxLength={8}
                        className="nb-input font-mono"
                        value={divergenceThreshold}
                        onChange={(e) => onDivergenceThresholdChange(sanitizeDecimalInput(e.target.value))}
                        placeholder="Ex.: 2.50"
                    />
                    <p className="text-[11px] opacity-65">
                        Destaca para o administrador quando a diferença entre a maior e a menor nota da banca atingir este valor
                    </p>
                    {errors.divergence_threshold && <p className="text-xs font-bold text-rose-600">{errors.divergence_threshold}</p>}
                </div>
            </div>

            <div className="flex flex-col gap-2.5">
                <label
                    className={`nb-card-muted flex items-start gap-3 p-3.5 ${canEditStructure ? 'cursor-pointer' : 'cursor-not-allowed opacity-70'} ${
                        blindReview ? 'bg-sky-100 text-neutral-950' : ''
                    }`}
                >
                    <input
                        type="checkbox"
                        checked={blindReview}
                        disabled={!canEditStructure}
                        onChange={(e) => onBlindReviewChange(e.target.checked)}
                        className="mt-0.5 size-4 accent-black"
                    />
                    <div className="space-y-0.5">
                        <div className="flex items-center gap-1.5">
                            <EyeOff className="size-3.5" />
                            <span className="text-xs font-black uppercase">Avaliação cega (Blind Review)</span>
                        </div>
                        <p className="text-xs font-medium opacity-80">
                            Oculta nome e e-mail dos candidatos para os avaliadores (exibindo "Candidato #001") até o encerramento oficial e restringe
                            a entrega exclusivamente a arquivo .zip
                        </p>
                    </div>
                </label>

                {blindReview && (
                    <div
                        role="status"
                        aria-live="polite"
                        className={`nb-card-muted flex flex-col gap-2 p-3 text-xs text-neutral-950 sm:flex-row sm:items-center sm:justify-between ${
                            overriddenFormatLabel ? 'bg-amber-100' : 'bg-[#faf7f0] dark:bg-neutral-900 dark:text-neutral-100'
                        }`}
                    >
                        <div className="flex items-start gap-2">
                            {overriddenFormatLabel ? (
                                <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                            ) : (
                                <Lock className="mt-0.5 size-3.5 shrink-0 opacity-75" />
                            )}

                            <p className="font-semibold">
                                {overriddenFormatLabel ? (
                                    <>
                                        O <strong>formato de entrega</strong> (seção 2) foi alterado automaticamente de{' '}
                                        <strong>{overriddenFormatLabel}</strong> para <strong>Arquivo (.zip)</strong> porque repositórios Git podem
                                        expor a identidade do candidato (desmarcar restaura a opção anterior)
                                    </>
                                ) : (
                                    <>
                                        O <strong>formato de entrega</strong> (seção 2) permanece travado em <strong>Arquivo (.zip)</strong> enquanto
                                        a avaliação cega estiver ativa
                                    </>
                                )}
                            </p>
                        </div>

                        <button
                            type="button"
                            onClick={handleJumpToSubmissionFormat}
                            className="inline-flex shrink-0 cursor-pointer items-center gap-1 self-start rounded-sm border-2 border-black bg-white px-2.5 py-1 text-[11px] font-extrabold text-neutral-950 shadow-[1px_1px_0_0_#000] transition-transform hover:-translate-x-0.5 hover:-translate-y-0.5 sm:self-center"
                        >
                            <ArrowUp className="size-3" />
                            Ver na seção 2
                        </button>
                    </div>
                )}
            </div>
        </section>
    );
}
