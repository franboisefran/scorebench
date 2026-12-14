import { Sigma } from 'lucide-react';

export function FormulaPill({ formula }: { formula: string }) {
    return (
        <span className="nb-code max-w-full gap-2 overflow-x-auto">
            <Sigma className="size-3.5 shrink-0" />
            <span className="truncate">{formula}</span>
        </span>
    );
}
