import { X } from 'lucide-react';
import { type ReactNode, useEffect } from 'react';

interface HomologationModalShellProps {
    kicker: string;
    kickerIcon?: ReactNode;
    headerClassName?: string;
    kickerClassName?: string;
    maxWidthClass?: string;
    scrollable?: boolean;
    processing: boolean;
    onClose: () => void;
    children: ReactNode;
}

export function HomologationModalShell({
    kicker,
    kickerIcon,
    headerClassName = 'bg-[#fbf8f2] dark:border-neutral-700 dark:bg-neutral-900',
    kickerClassName = 'opacity-75',
    maxWidthClass = 'max-w-lg',
    scrollable = true,
    processing,
    onClose,
    children,
}: HomologationModalShellProps) {
    useEffect(() => {
        function handleKeyDown(event: KeyboardEvent): void {
            if (event.key === 'Escape' && !processing) {
                onClose();
            }
        }

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [processing, onClose]);

    const cardOverflowClass = scrollable ? 'max-h-[90vh] overflow-y-auto' : 'overflow-hidden';

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
            role="dialog"
            aria-modal="true"
            onClick={() => {
                if (!processing) {
                    onClose();
                }
            }}
        >
            <div className={`nb-card w-full p-0 ${maxWidthClass} ${cardOverflowClass}`} onClick={(e) => e.stopPropagation()}>
                <div className={`flex items-center justify-between gap-2 border-b-2 border-black px-5 py-2.5 ${headerClassName}`}>
                    <span
                        className={`inline-flex items-center gap-1.5 font-mono text-[11px] font-black tracking-widest uppercase ${kickerClassName}`}
                    >
                        {kickerIcon}
                        {kicker}
                    </span>
                    <button
                        type="button"
                        disabled={processing}
                        onClick={onClose}
                        aria-label="Fechar"
                        className="rounded-sm p-1 opacity-70 hover:opacity-100"
                    >
                        <X className="size-4" />
                    </button>
                </div>

                {children}
            </div>
        </div>
    );
}
