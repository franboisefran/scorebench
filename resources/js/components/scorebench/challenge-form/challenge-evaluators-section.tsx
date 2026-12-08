import { type EvaluatorSummary } from '@/types/scorebench';
import { router } from '@inertiajs/react';
import { ExternalLink, RefreshCw, UserPlus, Users } from 'lucide-react';
import { useState } from 'react';

interface ChallengeEvaluatorsSectionProps {
    evaluators: EvaluatorSummary[];
    selectedIds: number[];
    onToggle: (evaluatorId: number) => void;
}

export function ChallengeEvaluatorsSection({
    evaluators,
    selectedIds,
    onToggle,
}: ChallengeEvaluatorsSectionProps) {
    const [reloading, setReloading] = useState(false);

    function reloadEvaluators(): void {
        setReloading(true);
        router.reload({
            only: ['evaluators'],
            onFinish: () => setReloading(false),
        });
    }

    return (
        <section className="nb-card flex flex-col gap-3 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                    <Users className="size-4" />
                    <h2 className="text-base font-black uppercase">5. Avaliadores vinculados</h2>
                </div>

                <div className="flex items-center gap-3">
                    <button
                        type="button"
                        onClick={reloadEvaluators}
                        disabled={reloading}
                        className="inline-flex cursor-pointer items-center gap-1 text-xs font-extrabold uppercase opacity-75 hover:opacity-100 disabled:opacity-40"
                    >
                        <RefreshCw className={`size-3.5 ${reloading ? 'animate-spin' : ''}`} />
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
                            Cadastre ou promova usuários para o perfil de avaliador e clique em "Atualizar lista"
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
                        const checked = selectedIds.includes(evaluator.id);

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
                                    onChange={() => onToggle(evaluator.id)}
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
    );
}