import InputError from '@/components/input-error';
import { Label } from '@/components/ui/label';
import { Plus, X } from 'lucide-react';
import { type KeyboardEvent, useState } from 'react';

interface TagListInputProps {
    id: string;
    label: string;
    hint?: string;
    values: string[];
    onChange: (nextValues: string[]) => void;
    placeholder?: string;
    maxItems: number;
    maxLength: number;
    error?: string;
    toneClass?: string;
}

export function TagListInput({
    id,
    label,
    hint,
    values,
    onChange,
    placeholder = 'Digite e pressione Enter',
    maxItems,
    maxLength,
    error,
    toneClass = 'bg-amber-100 text-neutral-950',
}: TagListInputProps) {
    const [draft, setDraft] = useState('');

    const isAtLimit = values.length >= maxItems;

    function addTag(rawValue: string): void {
        const cleaned = rawValue.replace(/,/g, '').trim();

        if (cleaned === '' || cleaned.length > maxLength || isAtLimit) {
            return;
        }

        const normalized = cleaned.toLocaleLowerCase('pt-BR');
        const alreadyExists = values.some((item) => item.toLocaleLowerCase('pt-BR') === normalized);

        if (alreadyExists) {
            setDraft('');
            return;
        }

        onChange([...values, cleaned]);
        setDraft('');
    }

    function removeTag(indexToRemove: number): void {
        onChange(values.filter((_, index) => index !== indexToRemove));
    }

    function handleKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
        if (event.key === 'Enter' || event.key === ',') {
            event.preventDefault();
            addTag(draft);
        }
    }

    return (
        <div className="grid gap-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
                <Label htmlFor={id} className="text-xs font-extrabold uppercase">
                    {label}
                </Label>
                <span className="font-mono text-[11px] opacity-65">
                    {values.length}/{maxItems}
                </span>
            </div>

            <div className="flex gap-2">
                <input
                    id={id}
                    type="text"
                    className="nb-input flex-1"
                    value={draft}
                    maxLength={maxLength}
                    disabled={isAtLimit}
                    placeholder={isAtLimit ? 'Limite máximo atingido' : placeholder}
                    onChange={(event) => setDraft(event.target.value)}
                    onKeyDown={handleKeyDown}
                />
                <button
                    type="button"
                    disabled={isAtLimit || draft.trim() === ''}
                    onClick={() => addTag(draft)}
                    className="nb-btn nb-btn-secondary shrink-0 px-3 text-xs disabled:opacity-50"
                >
                    <Plus className="size-3.5" />
                    Adicionar
                </button>
            </div>

            {values.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-0.5">
                    {values.map((tag, index) => (
                        <span
                            key={`${tag}-${index}`}
                            className={`inline-flex items-center gap-1.5 rounded-sm border-2 border-black px-2.5 py-1 text-xs font-bold shadow-[2px_2px_0_0_#000] ${toneClass}`}
                        >
                            {tag}
                            <button
                                type="button"
                                onClick={() => removeTag(index)}
                                aria-label={`Remover ${tag}`}
                                className="cursor-pointer rounded-xs opacity-70 hover:opacity-100"
                            >
                                <X className="size-3" />
                            </button>
                        </span>
                    ))}
                </div>
            )}

            {hint && <p className="text-xs opacity-70">{hint}</p>}

            <InputError message={error} />
        </div>
    );
}
