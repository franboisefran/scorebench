import { Sigma } from 'lucide-react';

interface ChallengeFormulaSectionProps {
    formula: string;
    validKeys: string[];
    error?: string;
    onChange: (formula: string) => void;
}

const FORMULA_OPERATORS = ['+', '-', '*', '/', '(', ')'] as const;

export function ChallengeFormulaSection({ formula, validKeys, error, onChange }: ChallengeFormulaSectionProps) {
    function appendToken(token: string): void {
        const trimmed = formula.trim();
        onChange(trimmed === '' ? token : `${trimmed} ${token}`);
    }

    return (
        <section className="nb-card flex flex-col gap-3 p-5">
            <div className="flex items-center gap-2">
                <Sigma className="size-4" />
                <h2 className="text-base font-black uppercase">
                    4. Fórmula de cálculo <span className="text-rose-600">*</span>
                </h2>
            </div>

            <p className="text-xs opacity-75">
                Use as chaves definidas acima com os operadores <code>+</code>, <code>-</code>, <code>*</code>,{' '}
                <code>/</code> e parênteses
            </p>

            <input
                id="formula"
                type="text"
                className="nb-input font-mono font-bold"
                value={formula}
                onChange={(e) => onChange(e.target.value)}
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
                                onClick={() => appendToken(key)}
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
                                onClick={() => appendToken(op)}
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

            {error && <p className="text-xs font-bold text-rose-600">{error}</p>}
        </section>
    );
}