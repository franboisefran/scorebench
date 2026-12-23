import { MetricCard } from '@/components/scorebench/metric-card';

interface ChallengeMetricsGridProps {
    submissionsCount: number;
    evaluatorsCount: number;
    evaluatorsPerSubmission: number;
    assignmentsCount: number;
}

export function ChallengeMetricsGrid({ submissionsCount, evaluatorsCount, evaluatorsPerSubmission, assignmentsCount }: ChallengeMetricsGridProps) {
    return (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <MetricCard label="Submissões" value={submissionsCount} hint="entregas" tone="neutral" />
            <MetricCard
                label="Banca confirmada"
                value={`${evaluatorsCount}/${evaluatorsPerSubmission}`}
                hint="mínimo"
                tone={evaluatorsCount >= evaluatorsPerSubmission ? 'success' : 'warning'}
            />
            <MetricCard label="Avaliadores/entrega" value={evaluatorsPerSubmission} hint="por submissão" tone="neutral" />
            <MetricCard label="Alocações criadas" value={assignmentsCount} hint="distribuídas" tone={assignmentsCount > 0 ? 'info' : 'neutral'} />
        </div>
    );
}
