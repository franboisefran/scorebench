export type MetricTone = 'neutral' | 'success' | 'warning' | 'pending' | 'info' | 'danger';

interface MetricCardProps {
    label: string;
    value: string | number;
    hint?: string;
    tone?: MetricTone;
}

const DOT_CLASS: Record<MetricTone, string> = {
    neutral: 'bg-zinc-300',
    success: 'bg-emerald-300',
    warning: 'bg-amber-300',
    pending: 'bg-orange-400',
    info: 'bg-sky-300',
    danger: 'bg-rose-300',
};

export function MetricCard({ label, value, hint, tone = 'neutral' }: MetricCardProps) {
    return (
        <div className="nb-card overflow-hidden p-0">
            <div className="flex items-center justify-between gap-2 border-b-2 border-black bg-[#faf7f0] px-4 py-2 dark:border-neutral-700 dark:bg-neutral-900">
                <p className="text-[11px] font-black tracking-wider uppercase opacity-80">{label}</p>
                <span className={`size-2.5 shrink-0 rounded-full border border-black ${DOT_CLASS[tone]}`} />
            </div>
            <div className="flex items-baseline justify-between gap-2 px-4 py-3.5">
                <p className="font-mono text-3xl font-black tracking-tight">{value}</p>
                {hint && <span className="text-xs font-semibold opacity-65">{hint}</span>}
            </div>
        </div>
    );
}
