import { MetricCard } from '@/components/scorebench/metric-card';

interface ChallengeMetricsGridProps {
    enrolledCandidatesCount?: number;
    submissionsCount: number;
    evaluatorsCount: number;
    evaluatorsPerSubmission: number;
    assignmentsCount: number;
}

export function ChallengeMetricsGrid({
    enrolledCandidatesCount = 0,
    submissionsCount,
    evaluatorsCount,
    evaluatorsPerSubmission,
    assignmentsCount,
}: ChallengeMetricsGridProps) {
    const conversionRate = enrolledCandidatesCount > 0 ? Math.min(100, Math.round((submissionsCount / enrolledCandidatesCount) * 100)) : null;

    return (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <MetricCard
                label="Inscritos"
                value={enrolledCandidatesCount}
                hint={conversionRate !== null ? `${conversionRate}% entregaram` : 'candidatos'}
                tone={enrolledCandidatesCount > 0 ? 'info' : 'neutral'}
            />
            <MetricCard label="Submissões" value={submissionsCount} hint="entregas" tone="neutral" />
            <MetricCard
                label="Banca confirmada"
                value={`${evaluatorsCount}/${evaluatorsPerSubmission}`}
                hint="mínimo"
                tone={evaluatorsCount >= evaluatorsPerSubmission ? 'success' : 'warning'}
            />
            <MetricCard label="Alocações criadas" value={assignmentsCount} hint="distribuídas" tone={assignmentsCount > 0 ? 'info' : 'neutral'} />
        </div>
    );
}
