<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Actions\Evaluation\GetChallengeRankingAction;
use App\Models\Challenge;
use App\Models\Submission;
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

        $filename = "ranking-{$challenge->slug}.csv";

        return response()->streamDownload(function () use ($challenge, $ranked, $submissions): void {
            $output = fopen('php://output', 'w');

            if ($output === false) {
                return;
            }

            // BOM UTF-8 para abrir com acentuação correta no Excel
            fwrite($output, "\xEF\xBB\xBF");

            $header = ['Posicao', 'Submissao', 'Candidato', 'Email'];

            foreach ($challenge->criteria as $criterion) {
                $header[] = $this->sanitizeCsvCell($criterion->name);
            }

            $header[] = 'Avaliacoes';
            $header[] = 'Nota final';

            if ($challenge->passing_score !== null) {
                $header[] = 'Resultado';
            }

            if ($challenge->divergence_threshold !== null) {
                $header[] = 'Amplitude';
                $header[] = 'Divergencia';
            }

            $header[] = 'Enviada Em';

            fputcsv($output, $header);

            foreach ($ranked as $entry) {
                /** @var Submission|null $submission */
                $submission = $submissions->get($entry->submissionId);

                $row = [
                    $entry->position !== null ? (string) $entry->position : 'Pendente',
                    $this->sanitizeCsvCell($submission?->title ?? "Submissao #{$entry->submissionId}"),
                    $this->sanitizeCsvCell($submission?->candidate->name ?? ''),
                    $this->sanitizeCsvCell($submission?->candidate->email ?? ''),
                ];

                foreach ($challenge->criteria as $criterion) {
                    $row[] = $entry->finalScore !== null
                        ? number_format($entry->criterionAverages[$criterion->key] ?? 0.0, 4, '.', '')
                        : '';
                }

                $row[] = (string) $entry->completedEvaluationsCount;
                $row[] = $entry->finalScore !== null ? number_format($entry->finalScore, 4, '.', '') : '';

                if ($challenge->passing_score !== null) {
                    $row[] = $entry->passed === null
                        ? 'Pendente'
                        : ($entry->passed ? 'Aprovado' : 'Nao classificado');
                }

                if ($challenge->divergence_threshold !== null) {
                    $row[] = number_format($entry->scoreSpread, 2, '.', '');
                    $row[] = $entry->hasDivergence ? 'Sim' : 'Nao';
                }

                $row[] = $entry->submittedAt->setTimezone(new \DateTimeZone('America/Sao_Paulo'))->format('Y-m-d H:i:s');

                fputcsv($output, $row);
            }

            fclose($output);
        }, $filename, [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    private function sanitizeCsvCell(string $value): string
    {
        if ($value !== '' && in_array($value[0], ['=', '+', '-', '@', "\t", "\r"], true)) {
            return "'".$value;
        }

        return $value;
    }
}
