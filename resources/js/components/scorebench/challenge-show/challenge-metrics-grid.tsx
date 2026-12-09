interface ChallengeMetricsGridProps {
    submissionsCount: number;
    evaluatorsCount: number;
    evaluatorsPerSubmission: number;
    assignmentsCount: number;
}

export function ChallengeMetricsGrid({
    submissionsCount,
    evaluatorsCount,
    evaluatorsPerSubmission,
    assignmentsCount,
}: ChallengeMetricsGridProps) {
    return (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="nb-card overflow-hidden p-0">
                <div className="border-b-2 border-black bg-amber-300 px-4 py-2 text-neutral-950">
                    <p className="text-[11px] font-black tracking-wider uppercase">Submissões</p>
                </div>
                <div className="flex items-baseline justify-between px-4 py-3">
                    <p className="font-mono text-3xl font-black">{submissionsCount}</p>
                    <span className="text-xs font-semibold opacity-65">entregas</span>
                </div>
            </div>

            <div className="nb-card overflow-hidden p-0">
                <div className="border-b-2 border-black bg-sky-300 px-4 py-2 text-neutral-950">
                    <p className="text-[11px] font-black tracking-wider uppercase">Avaliadores na banca</p>
                </div>
                <div className="flex items-baseline justify-between px-4 py-3">
                    <p className="font-mono text-3xl font-black">{evaluatorsCount}</p>
                    <span className="text-xs font-semibold opacity-65">vinculados</span>
                </div>
            </div>

            <div className="nb-card overflow-hidden p-0">
                <div className="border-b-2 border-black bg-lime-300 px-4 py-2 text-neutral-950">
                    <p className="text-[11px] font-black tracking-wider uppercase">Avaliadores/submissão</p>
                </div>
                <div className="flex items-baseline justify-between px-4 py-3">
                    <p className="font-mono text-3xl font-black">{evaluatorsPerSubmission}</p>
                    <span className="text-xs font-semibold opacity-65">por entrega</span>
                </div>
            </div>

            <div className="nb-card overflow-hidden p-0">
                <div className="border-b-2 border-black bg-rose-300 px-4 py-2 text-neutral-950">
                    <p className="text-[11px] font-black tracking-wider uppercase">Alocações criadas</p>
                </div>
                <div className="flex items-baseline justify-between px-4 py-3">
                    <p className="font-mono text-3xl font-black">{assignmentsCount}</p>
                    <span className="text-xs font-semibold opacity-65">distribuídas</span>
                </div>
            </div>
        </div>
    );
}