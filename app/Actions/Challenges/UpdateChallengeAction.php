<?php

declare(strict_types=1);

namespace App\Actions\Challenges;

use App\Domain\Evaluation\Data\CriterionInput;
use App\Domain\Evaluation\Exceptions\ChallengeException;
use App\Domain\Evaluation\Exceptions\InvalidAllocationException;
use App\Domain\Evaluation\Services\FormulaEngine;
use App\Enums\ChallengeAuditEvent;
use App\Enums\ChallengeDifficulty;
use App\Enums\ChallengeStatus;
use App\Enums\SubmissionFormat;
use App\Models\Challenge;
use App\Models\ChallengeAmendment;
use App\Models\User;
use App\Notifications\ChallengeAmendmentPublished;
use App\Support\ChallengeAuditLogger;
use Carbon\CarbonInterface;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Str;

final readonly class UpdateChallengeAction
{
    public function __construct(
        private FormulaEngine $formulaEngine,
        private ChallengeAuditLogger $auditLogger = new ChallengeAuditLogger,
    ) {}

    /**
     * @param  list<CriterionInput>|null  $criteria
     * @param  list<string>|null  $allowedLanguages
     */
    public function execute(
        User $editor,
        Challenge $challenge,
        string $title,
        ?string $description = null,
        int $evaluatorsPerSubmission = 2,
        ?string $track = null,
        ?ChallengeDifficulty $difficulty = null,
        ?array $allowedLanguages = null,
        SubmissionFormat $submissionFormat = SubmissionFormat::BOTH,
        ?CarbonInterface $submissionDeadline = null,
        ?CarbonInterface $invitationDeadline = null,
        ?string $starterUrl = null,
        ?string $formula = null,
        ?array $criteria = null,
        ?string $briefingPath = null,
        ?string $briefingOriginalName = null,
        ?int $briefingSize = null,
        bool $removeBriefing = false,
        ?float $passingScore = null,
        ?bool $blindReview = null,
        ?float $divergenceThreshold = null,
        bool $updatePassingScore = false,
        bool $updateDivergenceThreshold = false,
        ?string $amendmentReason = null,
    ): Challenge {
        if (! $editor->isAdmin()) {
            throw ChallengeException::onlyAdminCanCreateChallenge();
        }

        if ($challenge->status === ChallengeStatus::CLOSED) {
            throw ChallengeException::cannotEditClosedChallenge();
        }

        if ($evaluatorsPerSubmission < 1) {
            throw InvalidAllocationException::invalidEvaluatorsPerSubmission();
        }

        $canEditStructure = $challenge->status === ChallengeStatus::DRAFT;

        if ($canEditStructure && ($criteria !== null || $formula !== null)) {
            if ($criteria === null || $criteria === []) {
                throw ChallengeException::emptyCriteria();
            }

            $criterionKeys = [];

            foreach ($criteria as $criterion) {
                if (! preg_match('/^[a-zA-Z_][a-zA-Z0-9_]*$/', $criterion->key)) {
                    throw ChallengeException::invalidCriterionKey($criterion->key);
                }

                if (in_array($criterion->key, $criterionKeys, true)) {
                    throw ChallengeException::duplicateCriterionKey($criterion->key);
                }

                if ($criterion->minScore >= $criterion->maxScore) {
                    throw ChallengeException::invalidCriterionRange($criterion->key);
                }

                $criterionKeys[] = $criterion->key;
            }

            $this->formulaEngine->validate((string) $formula, $criterionKeys);
        }

        $publicChanges = ! $canEditStructure
            ? $this->detectPublicChanges(
                challenge: $challenge,
                title: $title,
                description: $description,
                track: $track,
                difficulty: $difficulty,
                allowedLanguages: $allowedLanguages,
                submissionFormat: $submissionFormat,
                submissionDeadline: $submissionDeadline,
                starterUrl: $starterUrl,
                briefingPath: $briefingPath,
                briefingOriginalName: $briefingOriginalName,
                removeBriefing: $removeBriefing,
            )
            : [];

        $cleanAmendmentReason = $amendmentReason !== null && trim($amendmentReason) !== ''
            ? trim($amendmentReason)
            : null;

        if ($publicChanges !== [] && $cleanAmendmentReason === null) {
            throw ChallengeException::amendmentReasonRequired();
        }

        $createdAmendment = null;

        $updated = DB::transaction(function () use (
            $editor,
            $challenge,
            $title,
            $description,
            $track,
            $difficulty,
            $allowedLanguages,
            $submissionFormat,
            $submissionDeadline,
            $invitationDeadline,
            $starterUrl,
            $evaluatorsPerSubmission,
            $canEditStructure,
            $formula,
            $criteria,
            $briefingPath,
            $briefingOriginalName,
            $briefingSize,
            $removeBriefing,
            $passingScore,
            $blindReview,
            $divergenceThreshold,
            $updatePassingScore,
            $updateDivergenceThreshold,
            $publicChanges,
            $cleanAmendmentReason,
            &$createdAmendment,
        ): Challenge {
            $attributes = [
                'title' => $title,
                'description' => $description,
                'track' => $track,
                'difficulty' => $difficulty,
                'allowed_languages' => $allowedLanguages ?: null,
                'submission_format' => $submissionFormat,
                'submission_deadline' => $submissionDeadline,
                'invitation_deadline' => $invitationDeadline,
                'starter_url' => $starterUrl,
                'evaluators_per_submission' => $evaluatorsPerSubmission,
            ];

            if ($updateDivergenceThreshold) {
                $attributes['divergence_threshold'] = $divergenceThreshold;
            }

            if ($canEditStructure) {
                if ($formula !== null) {
                    $attributes['formula'] = $formula;
                }

                if ($updatePassingScore) {
                    $attributes['passing_score'] = $passingScore;
                }

                if ($blindReview !== null) {
                    $attributes['blind_review'] = $blindReview;
                }
            }

            if ($briefingPath !== null) {
                $attributes['briefing_path'] = $briefingPath;
                $attributes['briefing_original_name'] = $briefingOriginalName;
                $attributes['briefing_size'] = $briefingSize;
            } elseif ($removeBriefing) {
                $attributes['briefing_path'] = null;
                $attributes['briefing_original_name'] = null;
                $attributes['briefing_size'] = null;
            }

            $challenge->update($attributes);

            if ($canEditStructure && $criteria !== null) {
                $challenge->criteria()->delete();

                foreach ($criteria as $index => $criterion) {
                    $challenge->criteria()->create([
                        'name' => $criterion->name,
                        'key' => $criterion->key,
                        'min_score' => $criterion->minScore,
                        'max_score' => $criterion->maxScore,
                        'sort_order' => $criterion->sortOrder > 0 ? $criterion->sortOrder : $index + 1,
                    ]);
                }
            }

            if ($publicChanges !== [] && $cleanAmendmentReason !== null) {
                $nextNumber = ((int) $challenge->amendments()->max('number')) + 1;

                $createdAmendment = ChallengeAmendment::create([
                    'challenge_id' => $challenge->id,
                    'author_id' => $editor->id,
                    'number' => $nextNumber,
                    'reason' => $cleanAmendmentReason,
                    'changes' => $publicChanges,
                ]);
            }

            if ($createdAmendment !== null) {
                $changedLabels = array_values(array_map(
                    static fn (array $change): string => (string) $change['label'],
                    $publicChanges,
                ));

                $this->auditLogger->log(
                    challenge: $challenge,
                    event: ChallengeAuditEvent::AMENDMENT_PUBLISHED,
                    summary: "Retificação #{$createdAmendment->number} publicada no edital",
                    actor: $editor,
                    metadata: [
                        'amendment_number' => $createdAmendment->number,
                        'reason' => $cleanAmendmentReason,
                        'changed_fields' => implode(', ', $changedLabels),
                    ],
                );
            } else {
                $this->auditLogger->log(
                    challenge: $challenge,
                    event: ChallengeAuditEvent::CHALLENGE_UPDATED,
                    summary: 'Configurações do desafio atualizadas',
                    actor: $editor,
                    metadata: [
                        'status' => $challenge->status->label(),
                    ],
                );
            }

            return $challenge->fresh(['criteria', 'evaluators', 'amendments.author']);
        });

        if ($createdAmendment !== null) {
            $recipients = $this->resolveAmendmentRecipients($updated, $editor);

            if ($recipients->isNotEmpty()) {
                Notification::send($recipients, new ChallengeAmendmentPublished($updated, $createdAmendment));
            }
        }

        return $updated;
    }

    /**
     * @param  list<string>|null  $allowedLanguages
     * @return list<array{field: string, label: string, from: ?string, to: ?string}>
     */
    private function detectPublicChanges(
        Challenge $challenge,
        string $title,
        ?string $description,
        ?string $track,
        ?ChallengeDifficulty $difficulty,
        ?array $allowedLanguages,
        SubmissionFormat $submissionFormat,
        ?CarbonInterface $submissionDeadline,
        ?string $starterUrl,
        ?string $briefingPath,
        ?string $briefingOriginalName,
        bool $removeBriefing,
    ): array {
        $changes = [];

        $normalizeString = static fn (?string $value): ?string => $value !== null && trim($value) !== '' ? trim($value) : null;

        $oldTitle = $normalizeString($challenge->title);
        $newTitle = $normalizeString($title);
        if ($oldTitle !== $newTitle) {
            $changes[] = ['field' => 'title', 'label' => 'Título', 'from' => $oldTitle, 'to' => $newTitle];
        }

        $oldDescription = $normalizeString($challenge->description);
        $newDescription = $normalizeString($description);
        if ($oldDescription !== $newDescription) {
            $changes[] = [
                'field' => 'description',
                'label' => 'Descrição',
                'from' => $oldDescription !== null ? Str::limit($oldDescription, 180) : null,
                'to' => $newDescription !== null ? Str::limit($newDescription, 180) : null,
            ];
        }

        $oldTrack = $normalizeString($challenge->track);
        $newTrack = $normalizeString($track);
        if ($oldTrack !== $newTrack) {
            $changes[] = ['field' => 'track', 'label' => 'Trilha', 'from' => $oldTrack, 'to' => $newTrack];
        }

        if ($challenge->difficulty !== $difficulty) {
            $changes[] = [
                'field' => 'difficulty',
                'label' => 'Nível',
                'from' => $challenge->difficulty?->label(),
                'to' => $difficulty?->label(),
            ];
        }

        $normalizeLanguages = static function (?array $items): array {
            $clean = array_values(array_unique(array_filter(
                array_map(static fn (mixed $v): string => trim((string) $v), $items ?? []),
                static fn (string $v): bool => $v !== '',
            )));
            sort($clean);

            return $clean;
        };

        $oldLanguages = $normalizeLanguages($challenge->allowed_languages);
        $newLanguages = $normalizeLanguages($allowedLanguages);
        if ($oldLanguages !== $newLanguages) {
            $changes[] = [
                'field' => 'allowed_languages',
                'label' => 'Linguagens permitidas',
                'from' => $oldLanguages !== [] ? implode(', ', $oldLanguages) : 'Livre',
                'to' => $newLanguages !== [] ? implode(', ', $newLanguages) : 'Livre',
            ];
        }

        $oldFormat = $challenge->submission_format ?? SubmissionFormat::BOTH;
        if ($oldFormat !== $submissionFormat) {
            $changes[] = [
                'field' => 'submission_format',
                'label' => 'Formato de entrega',
                'from' => $oldFormat->label(),
                'to' => $submissionFormat->label(),
            ];
        }

        $formatDeadlineKey = static fn (?CarbonInterface $dt): ?string => $dt?->copy()->utc()->format('Y-m-d H:i');
        $formatDeadlineLabel = static fn (?CarbonInterface $dt): ?string => $dt?->copy()->timezone('America/Sao_Paulo')->format('d/m/Y \à\s H:i');

        if ($formatDeadlineKey($challenge->submission_deadline) !== $formatDeadlineKey($submissionDeadline)) {
            $changes[] = [
                'field' => 'submission_deadline',
                'label' => 'Prazo de submissão',
                'from' => $formatDeadlineLabel($challenge->submission_deadline) ?? 'Sem prazo',
                'to' => $formatDeadlineLabel($submissionDeadline) ?? 'Sem prazo',
            ];
        }

        $oldStarter = $normalizeString($challenge->starter_url);
        $newStarter = $normalizeString($starterUrl);
        if ($oldStarter !== $newStarter) {
            $changes[] = ['field' => 'starter_url', 'label' => 'Repositório base', 'from' => $oldStarter, 'to' => $newStarter];
        }

        $oldBriefingName = $challenge->hasBriefing()
            ? ($challenge->briefing_original_name ?? basename((string) $challenge->briefing_path))
            : null;

        if ($briefingPath !== null) {
            $changes[] = [
                'field' => 'briefing',
                'label' => 'Especificação (briefing)',
                'from' => $oldBriefingName,
                'to' => $briefingOriginalName ?? basename($briefingPath),
            ];
        } elseif ($removeBriefing && $oldBriefingName !== null) {
            $changes[] = [
                'field' => 'briefing',
                'label' => 'Especificação (briefing)',
                'from' => $oldBriefingName,
                'to' => null,
            ];
        }

        return $changes;
    }

    /**
     * @return Collection<int, User>
     */
    private function resolveAmendmentRecipients(Challenge $challenge, User $editor): Collection
    {
        $evaluators = $challenge->evaluators()->get();

        $candidates = $challenge->status === ChallengeStatus::EVALUATING
            ? User::query()
                ->whereIn('id', $challenge->submissions()->select('candidate_id'))
                ->get()
            : $challenge->enrolledCandidates()
                ->get()
                ->merge(
                    User::query()
                        ->whereIn('id', $challenge->submissions()->select('candidate_id'))
                        ->get(),
                );

        return $evaluators
            ->merge($candidates)
            ->unique('id')
            ->reject(static fn (User $user): bool => $user->id === $editor->id)
            ->values();
    }
}
