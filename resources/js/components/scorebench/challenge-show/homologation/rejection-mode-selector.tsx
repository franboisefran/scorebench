import { type HomologationRejectionMode } from '@/types/scorebench';

interface RejectionModeSelectorProps {
    value: HomologationRejectionMode | null;
    onChange: (mode: HomologationRejectionMode) => void;
    appealWindowHours: number;
}

export function RejectionModeSelector({ value, onChange, appealWindowHours }: RejectionModeSelectorProps) {
    const options: { value: HomologationRejectionMode; title: string; description: string }[] = [
        {
            value: 'with_appeal',
            title: `Indeferir com recurso (${appealWindowHours}h — entrega congelada)`,
            description: 'Candidato pode enviar uma justificativa (ex.: liberar acesso a repositório privado) sem trocar arquivos ou links',
        },
        {
            value: 'with_resubmission',
            title: `Indeferir com autorização de ajuste (${appealWindowHours}h)`,
            description:
                'Permite um recurso com atualização de links ou substituição do arquivo .zip (ideal para falha sanável ou arquivo corrompido)',
        },
        {
            value: 'definitive',
            title: 'Indeferimento definitivo (sem recurso)',
            description: 'Encerra a possibilidade de recurso imediatamente para o candidato (casos de fraude, plágio ou entrega inválida)',
        },
    ];

    return (
        <div className="flex flex-col gap-2">
            <span className="text-xs font-extrabold uppercase">
                Modalidade do indeferimento <span className="text-rose-600">*</span>
            </span>
            <div className="flex flex-col gap-2">
                {options.map((option) => {
                    const selected = value === option.value;

                    return (
                        <label
                            key={option.value}
                            className={`flex cursor-pointer items-start gap-2.5 rounded-md border-2 border-black p-3 text-xs transition-colors ${
                                selected
                                    ? option.value === 'definitive'
                                        ? 'bg-rose-200 text-neutral-950'
                                        : 'bg-amber-200 text-neutral-950'
                                    : 'bg-[#fbf8f2] text-neutral-950 hover:bg-amber-50 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100'
                            }`}
                        >
                            <input
                                type="radio"
                                name="rejection_mode"
                                value={option.value}
                                checked={selected}
                                onChange={() => onChange(option.value)}
                                className="mt-0.5 accent-black"
                            />
                            <div className="space-y-0.5">
                                <p className="font-black">{option.title}</p>
                                <p className="leading-relaxed opacity-80">{option.description}</p>
                            </div>
                        </label>
                    );
                })}
            </div>
        </div>
    );
}
