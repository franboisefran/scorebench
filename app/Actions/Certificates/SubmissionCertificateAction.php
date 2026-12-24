<?php

declare(strict_types=1);

namespace App\Actions\Certificates;

use App\Actions\Evaluation\GetChallengeRankingAction;
use App\Enums\ChallengeStatus;
use App\Models\Submission;

final readonly class SubmissionCertificateAction
{
    public function __construct(
        private GetChallengeRankingAction $getRanking,
    ) {}

    /**
     * @return array{
     *     tier: array{
     *         is_podium: bool,
     *         document_title: string,
     *         badge_label: string,
     *         badge_bg: string,
     *         accent_bg: string,
     *         statement: string
     *     },
     *     candidateName: string,
     *     challengeTitle: string,
     *     challengeSlug: string,
     *     challengeTrack: ?string,
     *     submissionTitle: string,
     *     position: ?int,
     *     finalScore: ?string,
     *     evaluationsCount: int,
     *     issuedAt: string,
     *     verificationCode: string
     * }
     */
    public function build(Submission $submission): array
    {
        $submission->loadMissing(['challenge', 'candidate']);

        $challenge = $submission->challenge;
        $ranked = $this->getRanking->execute($challenge);

        $rankedEntry = null;
        foreach ($ranked as $item) {
            if ($item->submissionId === $submission->id) {
                $rankedEntry = $item;
                break;
            }
        }

        $position = $rankedEntry?->position;
        $finalScore = $rankedEntry?->finalScore;
        $issuedAt = ($challenge->closed_at ?? $challenge->updated_at ?? now())->timezone('America/Sao_Paulo');

        return [
            'tier' => $this->resolveTier($position),
            'candidateName' => $submission->candidate->name,
            'challengeTitle' => $challenge->title,
            'challengeSlug' => $challenge->slug,
            'challengeTrack' => $challenge->track,
            'submissionTitle' => $submission->title,
            'position' => $position,
            'finalScore' => $finalScore !== null ? number_format($finalScore, 2, ',', '.') : null,
            'evaluationsCount' => $rankedEntry?->completedEvaluationsCount ?? 0,
            'issuedAt' => $issuedAt->format('d/m/Y'),
            'verificationCode' => $this->makeVerificationCode($submission),
        ];
    }

    public function makeVerificationCode(Submission $submission): string
    {
        $submission->loadMissing('challenge');

        $challenge = $submission->challenge;
        $issuedAt = ($challenge->closed_at ?? $challenge->updated_at ?? now())->timezone('America/Sao_Paulo');

        $hash = strtoupper(substr(
            hash_hmac('sha256', "certificate:{$challenge->id}:{$submission->id}", (string) config('app.key')),
            0,
            8,
        ));

        return sprintf('SB-%s-%04d-%s', $issuedAt->format('Y'), $submission->id, $hash);
    }

    /**
     * @return array<string, mixed>|null
     */
    public function verify(string $rawCode): ?array
    {
        $normalized = strtoupper(trim($rawCode));

        if (! preg_match('/^SB-\d{4}-(\d+)-[A-F0-9]{8}$/', $normalized, $matches)) {
            return null;
        }

        $submissionId = (int) $matches[1];
        $submission = Submission::query()
            ->with([
                'challenge' => static fn ($query) => $query->withTrashed(),
                'candidate',
            ])
            ->find($submissionId);

        if (
            $submission === null
            || $submission->challenge === null
            || $submission->challenge->status !== ChallengeStatus::CLOSED
            || $submission->isRejected()
        ) {
            return null;
        }

        $expectedCode = $this->makeVerificationCode($submission);

        if (! hash_equals($expectedCode, $normalized)) {
            return null;
        }

        return $this->build($submission);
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
