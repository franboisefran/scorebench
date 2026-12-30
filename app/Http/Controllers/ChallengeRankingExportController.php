<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Actions\Evaluation\GetChallengeRankingAction;
use App\Models\Challenge;
use App\Models\Submission;
use App\Support\CsvExporter;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ChallengeRankingExportController extends Controller
{
    public function pdf(
        Request $request,
        Challenge $challenge,
        GetChallengeRankingAction $getRanking,
    ): Response {
        Gate::authorize('viewRanking', $challenge);

        $user = $request->user();
        $isBlind = $challenge->isBlindFor($user);
        $isAdmin = $user->isAdmin();

        $challenge->load('criteria');
        $ranked = $getRanking->execute($challenge);

        $submissions = Submission::query()
            ->where('challenge_id', $challenge->id)
            ->with('candidate:id,name,email')
            ->get()
            ->keyBy('id');

        $rows = array_map(static function ($entry) use ($submissions, $isBlind): array {
            /** @var Submission|null $submission */
            $submission = $submissions->get($entry->submissionId);

            return [
                'position' => $entry->position,
                'submission_title' => $submission?->title ?? "Submissão #{$entry->submissionId}",
                'candidate_name' => $submission === null
                    ? '—'
                    : ($isBlind ? $submission->maskedCandidateLabel() : $submission->candidate->name),
                'criterion_averages' => $entry->criterionAverages,
                'completed_evaluations_count' => $entry->completedEvaluationsCount,
                'final_score' => $entry->finalScore,
                'passed' => $entry->passed,
                'score_spread' => $entry->scoreSpread,
                'has_divergence' => $entry->hasDivergence,
            ];
        }, $ranked);

        $pdf = Pdf::setOptions([
            'isRemoteEnabled' => false,
            'isPhpEnabled' => false,
        ])->loadView('reports.ranking', [
            'challenge' => $challenge,
            'rows' => $rows,
            'isBlind' => $isBlind,
            'showDivergence' => $isAdmin && $challenge->divergence_threshold !== null,
            'issuedAt' => now()->timezone('America/Sao_Paulo')->format('d/m/Y H:i'),
        ])->setPaper('a4', 'landscape');

        return $pdf->download("ranking-{$challenge->slug}.pdf")
            ->header('X-Content-Type-Options', 'nosniff');
    }

    public function csv(
        Request $request,
        Challenge $challenge,
        GetChallengeRankingAction $getRanking,
    ): StreamedResponse {
        Gate::authorize('update', $challenge);

        $challenge->load('criteria');
        $ranked = $getRanking->execute($challenge);

        $submissions = Submission::query()
            ->where('challenge_id', $challenge->id)
            ->with('candidate:id,name,email')
            ->get()
            ->keyBy('id');

        $header = ['Posição', 'Submissão', 'Candidato', 'E-mail'];

        foreach ($challenge->criteria as $criterion) {
            $header[] = $criterion->name;
        }

        $header[] = 'Avaliações';
        $header[] = 'Nota final';

        if ($challenge->passing_score !== null) {
            $header[] = 'Resultado';
        }

        if ($challenge->divergence_threshold !== null) {
            $header[] = 'Amplitude';
            $header[] = 'Divergência';
        }

        $header[] = 'Enviada em';

        $rows = [];

        foreach ($ranked as $entry) {
            /** @var Submission|null $submission */
            $submission = $submissions->get($entry->submissionId);

            $row = [
                $entry->position !== null ? (string) $entry->position : 'Pendente',
                $submission?->title ?? "Submissão #{$entry->submissionId}",
                $submission?->candidate->name ?? '',
                $submission?->candidate->email ?? '',
            ];

            foreach ($challenge->criteria as $criterion) {
                $row[] = $entry->finalScore !== null
                    ? number_format($entry->criterionAverages[$criterion->key] ?? 0.0, 4, ',', '')
                    : '';
            }

            $row[] = (string) $entry->completedEvaluationsCount;
            $row[] = $entry->finalScore !== null ? number_format($entry->finalScore, 4, ',', '') : '';

            if ($challenge->passing_score !== null) {
                $row[] = $entry->passed === null
                    ? 'Pendente'
                    : ($entry->passed ? 'Aprovado' : 'Não classificado');
            }

            if ($challenge->divergence_threshold !== null) {
                $row[] = number_format($entry->scoreSpread, 2, ',', '');
                $row[] = $entry->hasDivergence ? 'Sim' : 'Não';
            }

            $row[] = CsvExporter::formatDateTime($entry->submittedAt);

            $rows[] = $row;
        }

        return CsvExporter::download("ranking-{$challenge->slug}.csv", $header, $rows);
    }
}
