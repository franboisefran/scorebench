import { type ChallengeDifficulty, type SelectOption } from '@/types/scorebench';
import { FileText, Plus, X } from 'lucide-react';
import { useState } from 'react';
import { type FormErrorMap } from './types';

interface ChallengeDetailsSectionProps {
    title: string;
    description: string;
    track: string;
    difficulty: ChallengeDifficulty | '';
    allowedLanguages: string[];
    difficultyOptions: SelectOption<ChallengeDifficulty>[];
    errors: FormErrorMap;
    onTitleChange: (value: string) => void;
    onDescriptionChange: (value: string) => void;
    onTrackChange: (value: string) => void;
    onDifficultyChange: (value: ChallengeDifficulty | '') => void;
    onAllowedLanguagesChange: (value: string[]) => void;
}

const TRACK_SUGGESTIONS = ['Back-end', 'Front-end', 'Full-Stack', 'Mobile', 'Dados', 'DevOps', 'QA', 'Segurança', 'IA / ML'] as const;

const LANGUAGE_SUGGESTIONS = [
    'Livre',
    'PHP',
    'Laravel',
    'TypeScript',
    'JavaScript',
    'React',
    'Vue',
    'Node.js',
    'Python',
    'Java',
    'Spring',
    'Go',
    'C#',
    'Kotlin',
    'Rust',
    'Docker',
    'PostgreSQL',
    'MySQL',
    'SQLite',
    'MongoDB',
    'Redis',
] as const;

export function ChallengeDetailsSection({
    title,
    description,
    track,
    difficulty,
    allowedLanguages,
    difficultyOptions,
    errors,
    onTitleChange,
    onDescriptionChange,
    onTrackChange,
    onDifficultyChange,
    onAllowedLanguagesChange,
}: ChallengeDetailsSectionProps) {
    const [languageDraft, setLanguageDraft] = useState('');

    function addLanguage(rawValue: string): void {
        const cleaned = rawValue.trim();
        if (cleaned === '') {
            return;
        }

        const alreadyExists = allowedLanguages.some((item) => item.toLowerCase() === cleaned.toLowerCase());
        if (alreadyExists || allowedLanguages.length >= 15) {
            setLanguageDraft('');
            return;
        }

        onAllowedLanguagesChange([...allowedLanguages, cleaned]);
        setLanguageDraft('');
    }

    function removeLanguage(target: string): void {
        onAllowedLanguagesChange(allowedLanguages.filter((item) => item !== target));
    }

    return (
        <section className="nb-card flex flex-col gap-4 p-5">
            <div className="flex items-center gap-2">
                <FileText className="size-4" />
                <h2 className="text-base font-black uppercase">1. Dados do desafio</h2>
            </div>

            <div className="flex flex-col gap-1.5">
                <label htmlFor="title" className="text-xs font-extrabold uppercase">
                    Título <span className="text-rose-600">*</span>
                </label>
                <input
                    id="title"
                    type="text"
                    className="nb-input"
                    value={title}
                    onChange={(e) => onTitleChange(e.target.value)}
                    placeholder="Ex.: Desafio Back-end: API de Agendamento de Salas"
                    required
                />
                {errors.title && <p className="text-xs font-bold text-rose-600">{errors.title}</p>}
            </div>

            <div className="flex flex-col gap-1.5">
                <label htmlFor="description" className="text-xs font-extrabold uppercase">
                    Resumo do desafio <span className="font-semibold normal-case opacity-60">(opcional)</span>
                </label>
                <textarea
                    id="description"
                    rows={3}
                    className="nb-input"
                    value={description}
                    onChange={(e) => onDescriptionChange(e.target.value)}
                    placeholder="Explique o objetivo geral do desafio - para requisitos extensos, você pode anexar um PDF ou Markdown na seção abaixo"
                />
                {errors.description && <p className="text-xs font-bold text-rose-600">{errors.description}</p>}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                    <label htmlFor="track" className="text-xs font-extrabold uppercase">
                        Trilha / Área <span className="font-semibold normal-case opacity-60">(opcional)</span>
                    </label>
                    <input
                        id="track"
                        type="text"
                        maxLength={60}
                        className="nb-input"
                        value={track}
                        onChange={(e) => onTrackChange(e.target.value)}
                        placeholder="Escolha uma sugestão abaixo ou digite outra área"
                    />
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {TRACK_SUGGESTIONS.map((suggestion) => (
                            <button
                                key={suggestion}
                                type="button"
                                onClick={() => onTrackChange(suggestion)}
                                className={`cursor-pointer rounded-sm border px-2 py-0.5 text-[11px] font-bold transition-colors ${
                                    track === suggestion
                                        ? 'border-black bg-amber-300 text-neutral-950'
                                        : 'border-black/25 bg-[#faf7f0] hover:border-black dark:border-neutral-700 dark:bg-neutral-900'
                                }`}
                            >
                                {suggestion}
                            </button>
                        ))}
                    </div>
                    {errors.track && <p className="text-xs font-bold text-rose-600">{errors.track}</p>}
                </div>

                <div className="flex flex-col gap-1.5">
                    <label htmlFor="difficulty" className="text-xs font-extrabold uppercase">
                        Nível <span className="font-semibold normal-case opacity-60">(opcional)</span>
                    </label>
                    <select
                        id="difficulty"
                        className="nb-input"
                        value={difficulty}
                        onChange={(e) => onDifficultyChange(e.target.value as ChallengeDifficulty | '')}
                    >
                        <option value="">Não especificado</option>
                        {difficultyOptions.map((option) => (
                            <option key={option.value} value={option.value}>
                                {option.label}
                            </option>
                        ))}
                    </select>
                    {errors.difficulty && <p className="text-xs font-bold text-rose-600">{errors.difficulty}</p>}
                </div>
            </div>

            <div className="flex flex-col gap-1.5">
                <label htmlFor="allowed-languages" className="text-xs font-extrabold uppercase">
                    Linguagens / Stack permitida <span className="font-semibold normal-case opacity-60">(opcional)</span>
                </label>

                <div className="flex gap-2">
                    <input
                        id="allowed-languages"
                        type="text"
                        className="nb-input flex-1"
                        value={languageDraft}
                        onChange={(e) => setLanguageDraft(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ',') {
                                e.preventDefault();
                                addLanguage(languageDraft);
                            }
                        }}
                        placeholder="Digite uma linguagem, framework ou banco e pressione Enter (ex.: PHP, PostgreSQL)"
                    />
                    <button type="button" onClick={() => addLanguage(languageDraft)} className="nb-btn nb-btn-secondary shrink-0">
                        <Plus className="size-4" />
                        Adicionar
                    </button>
                </div>

                {allowedLanguages.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                        {allowedLanguages.map((language) => (
                            <span
                                key={language}
                                className="inline-flex items-center gap-1 rounded-sm border-2 border-black bg-[#faf7f0] px-2 py-0.5 text-xs font-black text-neutral-950"
                            >
                                {language}
                                <button
                                    type="button"
                                    onClick={() => removeLanguage(language)}
                                    className="cursor-pointer opacity-70 hover:opacity-100"
                                    aria-label={`Remover ${language}`}
                                >
                                    <X className="size-3" />
                                </button>
                            </span>
                        ))}
                    </div>
                )}

                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    <span className="text-[11px] font-bold opacity-65">Sugestões:</span>
                    {LANGUAGE_SUGGESTIONS.filter((item) => !allowedLanguages.includes(item)).map((suggestion) => (
                        <button
                            key={suggestion}
                            type="button"
                            onClick={() => addLanguage(suggestion)}
                            className="cursor-pointer rounded-sm border border-black/25 bg-[#faf7f0] px-2 py-0.5 text-[11px] font-bold hover:border-black dark:border-neutral-700 dark:bg-neutral-900"
                        >
                            + {suggestion}
                        </button>
                    ))}
                </div>
                {errors.allowed_languages && <p className="text-xs font-bold text-rose-600">{errors.allowed_languages}</p>}
            </div>
        </section>
    );
}
