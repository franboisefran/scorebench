<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Actions\Evaluation\GetChallengeRankingAction;
use App\Models\Submission;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Str;

class SubmissionCertificateController extends Controller
{
    public function __invoke(
        Submission $submission,
        GetChallengeRankingAction $getRanking,
    ): Response {
        $submission->loadMissing(['challenge', 'candidate']);

        Gate::authorize('downloadCertificate', $submission);

        $challenge = $submission->challenge;
        $ranked = $getRanking->execute($challenge);

        $rankedEntry = null;
        foreach ($ranked as $item) {
            if ($item->submissionId === $submission->id) {
                $rankedEntry = $item;
                break;
            }
        }

        $position = $rankedEntry?->position;
        $finalScore = $rankedEntry?->finalScore;
        $tier = $this->resolveTier($position);

        $issuedAt = $challenge->updated_at ?? now();
        $hash = strtoupper(substr(
            hash_hmac('sha256', "certificate:{$challenge->id}:{$submission->id}", (string) config('app.key')),
            0,
            8,
        ));
        $verificationCode = sprintf('SB-%s-%04d-%s', $issuedAt->format('Y'), $submission->id, $hash);

        $pdf = Pdf::loadView('certificates.submission', [
            'tier' => $tier,
            'candidateName' => $submission->candidate->name,
            'challengeTitle' => $challenge->title,
            'challengeTrack' => $challenge->track,
            'submissionTitle' => $submission->title,
            'position' => $position,
            'finalScore' => $finalScore !== null ? number_format($finalScore, 2, ',', '.') : null,
            'evaluationsCount' => $rankedEntry?->completedEvaluationsCount ?? 0,
            'issuedAt' => $issuedAt->format('d/m/Y'),
            'verificationCode' => $verificationCode,
        ])->setPaper('a4', 'landscape');

        $filename = sprintf(
            'certificado-%s-%s.pdf',
            Str::slug($challenge->slug),
            Str::slug($submission->candidate->name),
        );

        return $pdf->download($filename);
    }

    /**
     * @return array{
     *     is_podium: bool,
     *     document_title: string,
     *     badge_label: string,
     *     badge_bg: string,
     *     accent_bg: string,
     *     statement: string
     * }
     */
    private function resolveTier(?int $position): array
    {
        return match ($position) {
            1 => [
                'is_podium' => true,
                'document_title' => 'CERTIFICADO DE PREMIAÇÃO',
                'badge_label' => '1º LUGAR // OURO',
                'badge_bg' => '#fcd34d',
                'accent_bg' => '#fef3c7',
                'statement' => 'conquistou o 1º lugar na classificação oficial do desafio técnico',
            ],
            2 => [
                'is_podium' => true,
                'document_title' => 'CERTIFICADO DE PREMIAÇÃO',
                'badge_label' => '2º LUGAR // PRATA',
                'badge_bg' => '#e5e7eb',
                'accent_bg' => '#f3f4f6',
                'statement' => 'conquistou o 2º lugar na classificação oficial do desafio técnico',
            ],
            3 => [
                'is_podium' => true,
                'document_title' => 'CERTIFICADO DE PREMIAÇÃO',
                'badge_label' => '3º LUGAR // BRONZE',
                'badge_bg' => '#fdba74',
                'accent_bg' => '#ffedd5',
                'statement' => 'conquistou o 3º lugar na classificação oficial do desafio técnico',
            ],
            default => [
                'is_podium' => false,
                'document_title' => 'CERTIFICADO DE PARTICIPAÇÃO',
                'badge_label' => 'PARTICIPAÇÃO',
                'badge_bg' => '#7dd3fc',
                'accent_bg' => '#e0f2fe',
                'statement' => 'participou e concluiu a entrega avaliada no desafio técnico',
            ],
        };
    }
}