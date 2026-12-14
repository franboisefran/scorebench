import { Trophy } from 'lucide-react';

export default function AppLogo() {
    return (
        <>
            <div className="flex aspect-square size-8 items-center justify-center rounded-md border-2 border-[var(--nb-ink)] bg-yellow-300 text-neutral-950">
                <Trophy className="size-4" />
            </div>
            <div className="ml-1 grid flex-1 text-left text-sm">
                <span className="mb-0.5 truncate leading-none font-black tracking-tight">ScoreBench</span>
            </div>
        </>
    );
}
