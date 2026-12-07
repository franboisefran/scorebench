<?php

declare(strict_types=1);

use App\Actions\Evaluation\AllocateChallengeEvaluatorsAction;
use App\Actions\Evaluation\GetChallengeRankingAction;
use App\Actions\Evaluation\SubmitEvaluationAction;
use App\Domain\Evaluation\Exceptions\EvaluationWorkflowException;
use App\Enums\AssignmentStatus;
use App\Enums\ChallengeStatus;
use App\Models\Challenge;
use App\Models\Criterion;
use App\Models\EvaluationAssignment;
use App\Models\Submission;
use App\Models\User;

it('runs the full evaluation workflow from allocation to deterministic ranking', function (): void {
    $challenge = Challenge::factory()->open()->create([
        'formula' => '(architecture * 0.6) + (code * 0.4)',
        'evaluators_per_submission' => 2,
    ]);

    Criterion::factory()->create([
        'challenge_id' => $challenge->id,
        'name' => 'Arquitetura',
        'key' => 'architecture',
        'min_score' => 0,
        'max_score' => 10,
        'sort_order' => 1,
    ]);

    Criterion::factory()->create([
        'challenge_id' => $challenge->id,
        'name' => 'Código',
        'key' => 'code',
        'min_score' => 0,
        'max_score' => 10,
        'sort_order' => 2,
    ]);

    $evaluators = User::factory()->evaluator()->count(3)->create();
    $challenge->evaluators()->attach($evaluators->pluck('id'));

    $firstSubmission = Submission::factory()->create([
        'challenge_id' => $challenge->id,
        'submitted_at' => now()->subMinutes(20),
    ]);

    $secondSubmission = Submission::factory()->create([
        'challenge_id' => $challenge->id,
        'submitted_at' => now()->subMinutes(10),
    ]);

    $allocate = app(AllocateChallengeEvaluatorsAction::class);
    $submit = app(SubmitEvaluationAction::class);
    $ranking = app(GetChallengeRankingAction::class);

    $createdAssignments = $allocate->execute($challenge);

    expect($createdAssignments)->toHaveCount(4)
        ->and($challenge->fresh()->status)->toBe(ChallengeStatus::EVALUATING)
        ->and($allocate->execute($challenge->fresh()))->toHaveCount(0);

    $firstAssignments = $firstSubmission->assignments()->get();
    $secondAssignments = $secondSubmission->assignments()->get();

    // Submissão 1: média final = 8.2 (architecture=7.0, code=10.0)
    foreach ($firstAssignments as $assignment) {
        $completed = $submit->execute(
            assignment: $assignment,
            scoresByCriterionKey: ['architecture' => 7.0, 'code' => 10.0],
            feedback: 'Código excelente, arquitetura pode evoluir',
        );

        expect($completed->status)->toBe(AssignmentStatus::COMPLETED)
            ->and($completed->computed_score)->toBe(8.2)
            ->and($completed->scores)->toHaveCount(2);
    }

    // Submissão 2: mesma média final = 8.2, mas melhor em architecture (sort_order 1)
    foreach ($secondAssignments as $assignment) {
        $submit->execute(
            assignment: $assignment,
            scoresByCriterionKey: ['architecture' => 9.0, 'code' => 7.0],
        );
    }

    $result = $ranking->execute($challenge->fresh());

    expect(array_map(fn ($row) => [$row->position, $row->submissionId, $row->finalScore], $result))->toBe([
        [1, $secondSubmission->id, 8.2],
        [2, $firstSubmission->id, 8.2],
    ])
        ->and($result[0]->criterionAverages)->toBe(['architecture' => 9.0, 'code' => 7.0])
        ->and($result[1]->criterionAverages)->toBe(['architecture' => 7.0, 'code' => 10.0]);
});

it('rejects allocation when challenge is draft or closed', function (ChallengeStatus $status): void {
    $challenge = Challenge::factory()->create(['status' => $status]);
    $allocate = app(AllocateChallengeEvaluatorsAction::class);

    expect(fn () => $allocate->execute($challenge))
        ->toThrow(EvaluationWorkflowException::class);
})->with([
    ChallengeStatus::DRAFT,
    ChallengeStatus::CLOSED,
]);

it('rejects submitting scores outside criterion bounds without persisting partial data', function (): void {
    $challenge = Challenge::factory()->evaluating()->create([
        'formula' => 'code',
    ]);

    Criterion::factory()->create([
        'challenge_id' => $challenge->id,
        'key' => 'code',
        'min_score' => 0,
        'max_score' => 10,
    ]);

    $submission = Submission::factory()->create(['challenge_id' => $challenge->id]);
    $assignment = EvaluationAssignment::factory()->forSubmission($submission)->create();

    $submit = app(SubmitEvaluationAction::class);

    expect(fn () => $submit->execute($assignment, ['code' => 11.5]))
        ->toThrow(EvaluationWorkflowException::class, "A nota do critério 'code' deve estar entre 0 e 10")
        ->and($assignment->fresh()->status)->toBe(AssignmentStatus::PENDING)
        ->and($assignment->scores()->count())->toBe(0);
});

it('rejects resubmitting an already completed evaluation', function (): void {
    $challenge = Challenge::factory()->evaluating()->create(['formula' => 'code']);

    Criterion::factory()->create([
        'challenge_id' => $challenge->id,
        'key' => 'code',
        'min_score' => 0,
        'max_score' => 10,
    ]);

    $submission = Submission::factory()->create(['challenge_id' => $challenge->id]);
    $assignment = EvaluationAssignment::factory()->forSubmission($submission)->create();

    $submit = app(SubmitEvaluationAction::class);
    $submit->execute($assignment, ['code' => 8.0]);

    expect(fn () => $submit->execute($assignment->fresh(), ['code' => 9.0]))
        ->toThrow(EvaluationWorkflowException::class, 'Esta avaliação já foi concluída');
});

it('rejects missing or unknown criterion keys on submission', function (): void {
    $challenge = Challenge::factory()->evaluating()->create(['formula' => 'code + impact']);

    Criterion::factory()->create(['challenge_id' => $challenge->id, 'key' => 'code']);
    Criterion::factory()->create(['challenge_id' => $challenge->id, 'key' => 'impact']);

    $submission = Submission::factory()->create(['challenge_id' => $challenge->id]);
    $assignment = EvaluationAssignment::factory()->forSubmission($submission)->create();

    $submit = app(SubmitEvaluationAction::class);

    expect(fn () => $submit->execute($assignment, ['code' => 8.0]))
        ->toThrow(EvaluationWorkflowException::class, "Nota ausente para o critério 'impact'");

    expect(fn () => $submit->execute($assignment, ['code' => 8.0, 'impact' => 7.0, 'extra' => 5.0]))
        ->toThrow(EvaluationWorkflowException::class, "O critério 'extra' não pertence a este desafio");
});
