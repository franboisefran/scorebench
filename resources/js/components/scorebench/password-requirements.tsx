import { Check, Circle } from 'lucide-react';

interface PasswordRule {
    id: string;
    label: string;
    test: (password: string) => boolean;
}

export const PASSWORD_RULES: PasswordRule[] = [
    {
        id: 'length',
        label: 'Mínimo 8 caracteres',
        test: (value) => value.length >= 8,
    },
    {
        id: 'mixed-case',
        label: 'Maiúscula e minúscula',
        test: (value) => /[a-z]/.test(value) && /[A-Z]/.test(value),
    },
    {
        id: 'number',
        label: 'Pelo menos um número',
        test: (value) => /[0-9]/.test(value),
    },
    {
        id: 'symbol',
        label: 'Pelo menos um símbolo',
        test: (value) => /[^a-zA-Z0-9]/.test(value),
    },
];

function randomInt(max: number): number {
    const array = new Uint32Array(1);
    crypto.getRandomValues(array);
    return array[0] % max;
}

export function generateStrongPassword(length = 12): string {
    const lower = 'abcdefghijkmnopqrstuvwxyz';
    const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    const digits = '23456789';
    const symbols = '!@#$%&*?-_';
    const all = lower + upper + digits + symbols;

    const chars = [
        lower[randomInt(lower.length)],
        upper[randomInt(upper.length)],
        digits[randomInt(digits.length)],
        symbols[randomInt(symbols.length)],
    ];

    while (chars.length < length) {
        chars.push(all[randomInt(all.length)]);
    }

    for (let i = chars.length - 1; i > 0; i--) {
        const j = randomInt(i + 1);
        [chars[i], chars[j]] = [chars[j], chars[i]];
    }

    return chars.join('');
}

export function PasswordRequirements({ password }: { password: string }) {
    return (
        <ul className="grid grid-cols-1 gap-1.5 pt-1 sm:grid-cols-2">
            {PASSWORD_RULES.map((rule) => {
                const passed = rule.test(password);

                return (
                    <li
                        key={rule.id}
                        className={`flex items-center gap-1.5 rounded-sm border px-2 py-1 text-[11px] font-bold transition-colors ${
                            passed
                                ? 'border-black bg-lime-200 text-neutral-950 dark:border-lime-400 dark:bg-lime-950/60 dark:text-lime-200'
                                : 'border-black/20 bg-[#fbf8f2] text-neutral-600 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-400'
                        }`}
                    >
                        {passed ? (
                            <Check className="size-3.5 shrink-0 stroke-[3]" />
                        ) : (
                            <Circle className="size-3 shrink-0 opacity-50" />
                        )}
                        <span>{rule.label}</span>
                    </li>
                );
            })}
        </ul>
    );
}