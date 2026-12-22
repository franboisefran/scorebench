import { type EvaluatorSummary } from '@/types/scorebench';
import { router } from '@inertiajs/react';
import { ExternalLink, Mail, Plus, RefreshCw, Trash2, UserPlus, Users } from 'lucide-react';
import { useState } from 'react';
import { type ExternalInvitationFormItem, type FormErrorMap } from './types';

interface ChallengeEvaluatorsSectionProps {
    evaluators: EvaluatorSummary[];
    selectedIds: number[];
    externalInvitations: ExternalInvitationFormItem[];
    errors: FormErrorMap;
    onToggle: (evaluatorId: number) => void;
    onExternalInvitationsChange: (items: ExternalInvitationFormItem[]) => void;
}

export function ChallengeEvaluatorsSection({
    evaluators,
    selectedIds,
    externalInvitations,
    errors,
    onToggle,
    onExternalInvitationsChange,
}: ChallengeEvaluatorsSectionProps) {
    const [reloading, setReloading] = useState(false);

    function reloadEvaluators(): void {
        setReloading(true);
        router.reload({
            only: ['evaluators'],
            onFinish: () => setReloading(false),
        });
    }

    function addExternalInvitation(): void {
        onExternalInvitationsChange([...externalInvitations, { name: '', email: '' }]);
    }

    function removeExternalInvitation(index: number): void {
        onExternalInvitationsChange(externalInvitations.filter((_, i) => i !== index));
    }

    function updateExternalInvitation(index: number, field: keyof ExternalInvitationFormItem, value: string): void {
        onExternalInvitationsChange(externalInvitations.map((item, i) => (i === index ? { ...item, [field]: value } : item)));
    }

    return (
        <section className="nb-card flex flex-col gap-5 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                    <div className="flex items-center gap-2">
                        <Users className="size-4" />
                        <h2 className="text-base font-black uppercase">5. Convidar avaliadores para a banca</h2>
                    </div>
                    <p className="mt-0.5 text-xs opacity-75">
                        Todos os selecionados receberão um convite para aceitar ou recusar antes da abertura do desafio
                    </p>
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

            <div className="space-y-2.5">
                <p className="text-xs font-extrabold uppercase opacity-80">Avaliadores já cadastrados na plataforma</p>

                {evaluators.length === 0 ? (
                    <div className="flex flex-col items-center justify-center gap-3 rounded-md border-2 border-dashed border-black/35 bg-[#fbf8f2] px-6 py-6 text-center dark:border-neutral-600 dark:bg-neutral-900/50">
                        <div className="flex size-10 items-center justify-center rounded-md border-2 border-black bg-sky-200 text-neutral-950 shadow-[2px_2px_0_0_#000]">
                            <UserPlus className="size-5" />
                        </div>
                        <div className="space-y-1">
                            <p className="text-sm font-extrabold">Nenhum avaliador cadastrado ainda</p>
                            <p className="text-xs opacity-70">
                                Você pode convidar avaliadores externos por e-mail logo abaixo ou cadastrar usuários e clicar em "Atualizar lista"
                            </p>
                        </div>
                    </div>
                ) : (
                    <div className="grid gap-3 sm:grid-cols-2">
                        {evaluators.map((evaluator) => {
                            const checked = selectedIds.includes(evaluator.id);

                            return (
                                <label
                                    key={evaluator.id}
                                    className={`nb-card-muted flex cursor-pointer items-center gap-3 p-3 ${checked ? 'bg-amber-200 text-black' : ''}`}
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
            </div>

            <div className="space-y-3 border-t border-black/15 pt-4 dark:border-white/15">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                        <div className="flex items-center gap-1.5">
                            <Mail className="size-3.5" />
                            <p className="text-xs font-extrabold uppercase opacity-80">Convidar avaliadores externos (sem conta cadastrada)</p>
                        </div>
                        <p className="mt-0.5 text-[11px] opacity-65">
                            Eles receberão um link por e-mail para criar a conta de avaliador no primeiro acesso
                        </p>
                    </div>

                    <button type="button" onClick={addExternalInvitation} className="nb-btn nb-btn-info px-3 py-1.5 text-xs">
                        <Plus className="size-3.5" />
                        Adicionar e-mail
                    </button>
                </div>

                {errors.external_invitations && <p className="text-xs font-bold text-rose-600">{errors.external_invitations}</p>}

                {externalInvitations.length > 0 && (
                    <div className="flex flex-col gap-2.5">
                        {externalInvitations.map((item, index) => (
                            <div key={index} className="nb-card-muted grid gap-3 p-3.5 sm:grid-cols-12">
                                <div className="flex flex-col gap-1 sm:col-span-5">
                                    <label className="text-[11px] font-extrabold uppercase">Nome (opcional)</label>
                                    <input
                                        type="text"
                                        className="nb-input"
                                        value={item.name}
                                        onChange={(e) => updateExternalInvitation(index, 'name', e.target.value)}
                                        placeholder="Ex.: Dra. Ana Paula"
                                    />
                                    {errors[`external_invitations.${index}.name`] && (
                                        <p className="text-xs font-bold text-rose-600">{errors[`external_invitations.${index}.name`]}</p>
                                    )}
                                </div>

                                <div className="flex flex-col gap-1 sm:col-span-6">
                                    <label className="text-[11px] font-extrabold uppercase">
                                        E-mail <span className="text-rose-600">*</span>
                                    </label>
                                    <input
                                        type="email"
                                        className="nb-input"
                                        value={item.email}
                                        onChange={(e) => updateExternalInvitation(index, 'email', e.target.value)}
                                        placeholder="avaliador@instituicao.com"
                                        required
                                    />
                                    {errors[`external_invitations.${index}.email`] && (
                                        <p className="text-xs font-bold text-rose-600">{errors[`external_invitations.${index}.email`]}</p>
                                    )}
                                </div>

                                <div className="flex items-end justify-end sm:col-span-1">
                                    <button
                                        type="button"
                                        onClick={() => removeExternalInvitation(index)}
                                        className="nb-btn nb-btn-danger px-2.5 py-2"
                                        title="Remover convite"
                                    >
                                        <Trash2 className="size-3.5" />
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </section>
    );
}
