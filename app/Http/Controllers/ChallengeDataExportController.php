<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Enums\AssignmentStatus;
use App\Enums\ChallengeAuditCategory;
use App\Enums\ChallengeStatus;
use App\Enums\HomologationAppealStatus;
use App\Enums\HomologationStatus;
use App\Models\Challenge;
use App\Models\ChallengeAuditLog;
use App\Models\EvaluationAssignment;
use App\Models\Submission;
use App\Support\CsvExporter;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ChallengeDataExportController extends Controller
{
    public function enrollments(Challenge $challenge): StreamedResponse
    {
        Gate::authorize('update', $challenge);

        $enrolled = $challenge->enrolledCandidates()
            ->orderBy('challenge_enrollments.enrolled_at')
            ->orderBy('users.name')
            ->get(['users.id', 'users.name', 'users.email']);

        $submissionsByCandidate = $challenge->submissions()
            ->get(['id', 'candidate_id', 'title', 'homologation_status', 'submitted_at'])
            ->keyBy('candidate_id');

        $header = [
            'Candidato',
            'E-mail',
            'Inscrito em',
            'Status da entrega',
            'Submissão',
            'Homologação',
            'Enviada em',
        ];

        $rows = [];

        foreach ($enrolled as $candidate) {
            /** @var Submission|null $submission */
            $submission = $submissionsByCandidate->get($candidate->id);

            $rows[] = [
                $candidate->name,
                $candidate->email,
                CsvExporter::formatDateTime($candidate->pivot?->enrolled_at !== null ? (string) $candidate->pivot->enrolled_at : null),
                $submission !== null ? 'Enviada' : 'Pendente',
                $submission?->title ?? '',
                $submission !== null ? $this->homologationLabel($submission->homologation_status) : '',
                CsvExporter::formatDateTime($submission?->submitted_at),
            ];
        }

        return CsvExporter::download("inscritos-{$challenge->slug}.csv", $header, $rows);
    }

    public function submissions(Challenge $challenge): StreamedResponse
    {
        Gate::authorize('update', $challenge);

        $submissions = $challenge->submissions()
            ->with(['candidate:id,name,email', 'homologator:id,name', 'appealResolver:id,name'])
            ->orderBy('submitted_at')
            ->orderBy('id')
            ->get();

        $header = [
            'ID',
            'Submissão',
            'Candidato',
            'E-mail',
            'Stack',
            'Repositório',
            'Demo',
            'Anexo',
            'Enviada em',
            'Homologação',
            'Homologado em',
            'Responsável homologação',
            'Observações homologação',
            'Status recurso',
            'Prazo recurso',
            'Motivo recurso',
            'Decisão recurso',
        ];

        $rows = [];

        foreach ($submissions as $submission) {
            $appealStatus = $submission->appealStatus();

            $rows[] = [
                (string) $submission->id,
                $submission->title,
                $submission->candidate?->name ?? '',
                $submission->candidate?->email ?? '',
                $submission->tech_stack ?? '',
                $submission->repository_url ?? '',
                $submission->demo_url ?? '',
                $submission->hasArchive() ? ($submission->archive_original_name ?? 'Anexado') : '',
                CsvExporter::formatDateTime($submission->submitted_at),
                $this->homologationLabel($submission->homologation_status),
                CsvExporter::formatDateTime($submission->homologated_at),
                $submission->homologator?->name ?? '',
                $submission->homologation_notes ?? '',
                $this->appealStatusLabel($appealStatus),
                CsvExporter::formatDateTime($submission->homologation_appeal_deadline),
                $submission->homologation_appeal_reason ?? '',
                $submission->homologation_appeal_decision_notes ?? '',
            ];
        }

        return CsvExporter::download("submissoes-{$challenge->slug}.csv", $header, $rows);
    }

    public function evaluations(Challenge $challenge): StreamedResponse
    {
        Gate::authorize('update', $challenge);

        $challenge->load('criteria');
        $isBlindActive = $challenge->blind_review && $challenge->status !== ChallengeStatus::CLOSED;

        $assignments = $challenge->assignments()
            ->with([
                'submission.candidate:id,name,email',
                'evaluator:id,name,email',
                'scores',
            ])
            ->orderBy('submission_id')
            ->orderBy('id')
            ->get();

        $spreadBySubmission = [];
        $completedCountsBySubmission = [];

        foreach ($assignments->groupBy('submission_id') as $submissionId => $group) {
            $completedScores = $group
                ->filter(static fn (EvaluationAssignment $a): bool => $a->status === AssignmentStatus::COMPLETED && $a->computed_score !== null)
                ->map(static fn (EvaluationAssignment $a): float => (float) $a->computed_score)
                ->values();

            $completedCountsBySubmission[(int) $submissionId] = $completedScores->count();
            $spreadBySubmission[(int) $submissionId] = $completedScores->count() >= 2
                ? ((float) $completedScores->max() - (float) $completedScores->min())
                : 0.0;
        }

        $header = [
            'Submissão ID',
            'Submissão',
            'Candidato',
            'E-mail candidato',
            'Avaliador',
            'E-mail avaliador',
            'Status avaliação',
        ];

        foreach ($challenge->criteria as $criterion) {
            $header[] = $criterion->name;
        }

        $header[] = 'Nota calculada';

        if ($challenge->divergence_threshold !== null) {
            $header[] = 'Amplitude submissão';
            $header[] = 'Divergência';
        }

        $header[] = 'Feedback';
        $header[] = 'Concluída em';

        $rows = [];

        foreach ($assignments as $assignment) {
            $submission = $assignment->submission;
            $scoresByCriterion = $assignment->scores->keyBy('criterion_id');

            $candidateName = $submission === null
                ? ''
                : ($isBlindActive ? $submission->maskedCandidateLabel() : ($submission->candidate?->name ?? ''));
            $candidateEmail = $isBlindActive
                ? 'Oculto (Blind Review)'
                : ($submission?->candidate?->email ?? '');

            $row = [
                (string) $assignment->submission_id,
                $submission?->title ?? "Submissão #{$assignment->submission_id}",
                $candidateName,
                $candidateEmail,
                $assignment->evaluator?->name ?? '',
                $assignment->evaluator?->email ?? '',
                $this->assignmentStatusLabel($assignment->status),
            ];

            foreach ($challenge->criteria as $criterion) {
                $scoreRecord = $scoresByCriterion->get($criterion->id);
                $row[] = $scoreRecord !== null
                    ? number_format((float) $scoreRecord->score, 2, ',', '')
                    : '';
            }

            $row[] = $assignment->computed_score !== null
                ? number_format((float) $assignment->computed_score, 4, ',', '')
                : '';

            if ($challenge->divergence_threshold !== null) {
                $spread = $spreadBySubmission[$assignment->submission_id] ?? 0.0;
                $completedCount = $completedCountsBySubmission[$assignment->submission_id] ?? 0;
                $hasDivergence = $completedCount >= 2 && $spread >= $challenge->divergence_threshold;

                $row[] = number_format($spread, 2, ',', '');
                $row[] = $hasDivergence ? 'Sim' : 'Não';
            }

            $row[] = $assignment->feedback ?? '';
            $row[] = CsvExporter::formatDateTime($assignment->completed_at);

            $rows[] = $row;
        }

        return CsvExporter::download("avaliacoes-{$challenge->slug}.csv", $header, $rows);
    }

    public function audit(Request $request, Challenge $challenge): StreamedResponse
    {
        Gate::authorize('viewAudit', $challenge);

        $search = trim((string) $request->string('q', ''));
        $category = (string) $request->string('category', 'all');
        $actorFilter = (string) $request->string('actor', 'all');

        if ($category !== 'all' && ! in_array($category, ChallengeAuditCategory::values(), true)) {
            $category = 'all';
        }

        $query = $challenge->auditLogs()
            ->with('actor:id,name,role')
            ->latest('created_at')
            ->latest('id');

        if ($category !== 'all') {
            $query->where('category', $category);
        }

        if ($actorFilter === 'system') {
            $query->whereNull('actor_id');
        } elseif ($actorFilter !== 'all' && ctype_digit($actorFilter)) {
            $query->where('actor_id', (int) $actorFilter);
        }

        if ($search !== '') {
            $pattern = '%'.mb_strtolower($search).'%';

            $query->where(static function (Builder $builder) use ($pattern): void {
                $builder->whereRaw('LOWER(summary) LIKE ?', [$pattern])
                    ->orWhereRaw("LOWER(COALESCE(actor_label, '')) LIKE ?", [$pattern])
                    ->orWhereHas('actor', static function (Builder $actorQuery) use ($pattern): void {
                        $actorQuery->whereRaw('LOWER(name) LIKE ?', [$pattern]);
                    });
            });
        }

        $logs = $query->get();

        $header = [
            'Data/Hora',
            'Categoria',
            'Evento',
            'Responsável',
            'Perfil',
            'Resumo',
            'Detalhes',
        ];

        $rows = [];

        foreach ($logs as $log) {
            /** @var ChallengeAuditLog $log */
            $details = collect($log->metadata ?? [])
                ->filter(static fn (mixed $value, string|int $key): bool => $key !== 'source_challenge_id' && $value !== null && trim((string) $value) !== '')
                ->map(static fn (mixed $value, string|int $key): string => "{$key}: {$value}")
                ->implode(' | ');

            $rows[] = [
                CsvExporter::formatDateTime($log->created_at),
                $log->category->label(),
                $log->event->label(),
                $log->resolvedActorName(),
                $log->actor?->role?->label() ?? 'Sistema',
                $log->summary,
                $details,
            ];
        }

        return CsvExporter::download("auditoria-{$challenge->slug}.csv", $header, $rows);
    }

    private function homologationLabel(?HomologationStatus $status): string
    {
        return match ($status) {
            HomologationStatus::PENDING => 'Pendente',
            HomologationStatus::APPROVED => 'Homologada',
            HomologationStatus::REJECTED => 'Indeferida',
            null => 'Pendente',
        };
    }

    private function appealStatusLabel(HomologationAppealStatus $status): string
    {
        return match ($status) {
            HomologationAppealStatus::NONE => 'Sem recurso',
            HomologationAppealStatus::PENDING => 'Em análise',
            HomologationAppealStatus::GRANTED => 'Deferido',
            HomologationAppealStatus::DENIED => 'Indeferido',
        };
    }

    private function assignmentStatusLabel(?AssignmentStatus $status): string
    {
        return match ($status) {
            AssignmentStatus::PENDING => 'Pendente',
            AssignmentStatus::COMPLETED => 'Concluída',
            null => 'Pendente',
        };
    }
}
