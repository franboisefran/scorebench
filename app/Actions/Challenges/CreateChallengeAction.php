<?php

declare(strict_types=1);

namespace App\Actions\Challenges;

use App\Actions\Invitations\InviteEvaluatorAction;
use App\Domain\Evaluation\Data\CriterionInput;
use App\Domain\Evaluation\Exceptions\ChallengeException;
use App\Domain\Evaluation\Exceptions\InvalidAllocationException;
use App\Domain\Evaluation\Services\FormulaEngine;
use App\Enums\ChallengeAuditEvent;
use App\Enums\ChallengeDifficulty;
use App\Enums\ChallengeStatus;
use App\Enums\SubmissionFormat;
use App\Enums\UserRole;
use App\Models\Challenge;
use App\Models\User;
use App\Support\ChallengeAuditLogger;
use Carbon\CarbonInterface;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

final readonly class CreateChallengeAction
{
    public function __construct(
        private FormulaEngine $formulaEngine,
        private InviteEvaluatorAction $inviteEvaluator,
        private ChallengeAuditLogger $auditLogger = new ChallengeAuditLogger,
    ) {}

    /**
     * @param  list<CriterionInput>  $criteria
     * @param  list<int>  $evaluatorIds
     * @param  list<array{name: ?string, email: string}>  $externalInvitations
     * @param  list<string>|null  $allowedLanguages
     */
    public function execute(
        User $creator,
        string $title,
        string $formula,
        array $criteria,
        ?string $description = null,
        int $evaluatorsPerSubmission = 2,
        array $evaluatorIds = [],
        array $externalInvitations = [],
        ?string $track = null,
        ?ChallengeDifficulty $difficulty = null,
        ?array $allowedLanguages = null,
        SubmissionFormat $submissionFormat = SubmissionFormat::BOTH,
        ?CarbonInterface $submissionDeadline = null,
        ?CarbonInterface $invitationDeadline = null,
        ?string $starterUrl = null,
        ?string $briefingPath = null,
        ?string $briefingOriginalName = null,
        ?int $briefingSize = null,
        ?float $passingScore = null,
        bool $blindReview = false,
        ?float $divergenceThreshold = null,
    ): Challenge {
        if (! $creator->isAdmin()) {
            throw ChallengeException::onlyAdminCanCreateChallenge();
        }

        if ($evaluatorsPerSubmission < 1) {
            throw InvalidAllocationException::invalidEvaluatorsPerSubmission();
        }

        if ($criteria === []) {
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

        $this->formulaEngine->validate($formula, $criterionKeys);

        $uniqueEvaluatorIds = array_values(array_unique($evaluatorIds));
        $selectedEvaluators = collect();

        if ($uniqueEvaluatorIds !== []) {
            $selectedEvaluators = User::query()
                ->whereIn('id', $uniqueEvaluatorIds)
                ->where('role', UserRole::EVALUATOR->value)
                ->get(['id', 'name', 'email']);

            if ($selectedEvaluators->count() !== count($uniqueEvaluatorIds)) {
                throw ChallengeException::invalidEvaluators();
            }
        }

        return DB::transaction(function () use (
            $creator,
            $title,
            $description,
            $track,
            $difficulty,
            $allowedLanguages,
            $submissionFormat,
            $submissionDeadline,
            $invitationDeadline,
            $starterUrl,
            $briefingPath,
            $briefingOriginalName,
            $briefingSize,
            $formula,
            $passingScore,
            $blindReview,
            $divergenceThreshold,
            $evaluatorsPerSubmission,
            $criteria,
            $selectedEvaluators,
            $externalInvitations,
        ): Challenge {
            $challenge = Challenge::create([
                'created_by' => $creator->id,
                'title' => $title,
                'slug' => $this->generateUniqueSlug($title),
                'description' => $description,
                'track' => $track,
                'difficulty' => $difficulty,
                'allowed_languages' => $allowedLanguages ?: null,
                'submission_format' => $submissionFormat,
                'submission_deadline' => $submissionDeadline,
                'invitation_deadline' => $invitationDeadline,
                'starter_url' => $starterUrl,
                'briefing_path' => $briefingPath,
                'briefing_original_name' => $briefingOriginalName,
                'briefing_size' => $briefingSize,
                'formula' => $formula,
                'passing_score' => $passingScore,
                'blind_review' => $blindReview,
                'divergence_threshold' => $divergenceThreshold,
                'evaluators_per_submission' => $evaluatorsPerSubmission,
                'status' => ChallengeStatus::DRAFT,
            ]);

            foreach ($criteria as $index => $criterion) {
                $challenge->criteria()->create([
                    'name' => $criterion->name,
                    'key' => $criterion->key,
                    'min_score' => $criterion->minScore,
                    'max_score' => $criterion->maxScore,
                    'sort_order' => $criterion->sortOrder > 0 ? $criterion->sortOrder : $index + 1,
                ]);
            }

            $this->auditLogger->log(
                challenge: $challenge,
                event: ChallengeAuditEvent::CHALLENGE_CREATED,
                summary: "Desafio \"{$challenge->title}\" criado em rascunho",
                actor: $creator,
                metadata: [
                    'criteria_count' => count($criteria),
                    'evaluators_per_submission' => $evaluatorsPerSubmission,
                    'blind_review' => $blindReview ? 'Sim' : 'Não',
                ],
            );

            $invitedEmails = [];

            foreach ($selectedEvaluators as $evaluator) {
                $emailKey = Str::lower(trim($evaluator->email));
                $invitedEmails[$emailKey] = true;

                $this->inviteEvaluator->execute(
                    inviter: $creator,
                    challenge: $challenge,
                    email: $evaluator->email,
                    name: $evaluator->name,
                );
            }

            foreach ($externalInvitations as $external) {
                $emailKey = Str::lower(trim($external['email']));

                if ($emailKey === '' || isset($invitedEmails[$emailKey])) {
                    continue;
                }

                $invitedEmails[$emailKey] = true;

                $this->inviteEvaluator->execute(
                    inviter: $creator,
                    challenge: $challenge,
                    email: $emailKey,
                    name: $external['name'] ?? null,
                );
            }

            return $challenge->fresh(['criteria', 'evaluators', 'invitations']);
        });
    }

    private function generateUniqueSlug(string $title): string
    {
        $base = Str::slug($title) ?: 'challenge';
        $slug = $base;
        $suffix = 2;

        while (Challenge::where('slug', $slug)->exists()) {
            $slug = "{$base}-{$suffix}";
            $suffix++;
        }

        return $slug;
    }
}
