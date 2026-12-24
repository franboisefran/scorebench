<?php

declare(strict_types=1);

use App\Enums\AssignmentStatus;
use App\Enums\ChallengeStatus;
use App\Enums\UserRole;
use App\Models\Challenge;
use App\Models\Criterion;
use App\Models\EvaluationAssignment;
use App\Models\EvaluationScore;
use App\Models\Submission;
use App\Models\User;
use Illuminate\Database\QueryException;

it('connects the full evaluation domain graph and casts enums properly', function (): void {
    $admin = User::factory()->admin()->create();
    $evaluator = User::factory()->evaluator()->create();
    $candidate = User::factory()->candidate()->create();

    $challenge = Challenge::factory()->open()->create([
        'created_by' => $admin->id,
    ]);

    $challenge->evaluators()->attach($evaluator->id);

    $secondCriterion = Criterion::factory()->create([
        'challenge_id' => $challenge->id,
        'key' => 'impact',
        'sort_order' => 2,
    ]);

    $firstCriterion = Criterion::factory()->create([
        'challenge_id' => $challenge->id,
        'key' => 'code_quality',
        'sort_order' => 1,
    ]);

    $submission = Submission::factory()->create([
        'challenge_id' => $challenge->id,
        'candidate_id' => $candidate->id,
    ]);

    $assignment = EvaluationAssignment::factory()
        ->forSubmission($submission)
        ->completed(9.25)
        ->create([
            'evaluator_id' => $evaluator->id,
        ]);

    $score = EvaluationScore::factory()->create([
        'assignment_id' => $assignment->id,
        'criterion_id' => $firstCriterion->id,
        'score' => 9.5,
    ]);

    expect($admin->role)->toBe(UserRole::ADMIN)
        ->and($admin->isAdmin())->toBeTrue()
        ->and($evaluator->isEvaluator())->toBeTrue()
        ->and($candidate->isCandidate())->toBeTrue()
        ->and($challenge->status)->toBe(ChallengeStatus::OPEN)
        ->and($challenge->creator->is($admin))->toBeTrue()
        ->and($admin->createdChallenges)->toHaveCount(1)
        ->and($challenge->criteria->pluck('id')->all())->toBe([$firstCriterion->id, $secondCriterion->id])
        ->and($challenge->evaluators->pluck('id')->all())->toBe([$evaluator->id])
        ->and($evaluator->assignedChallenges->pluck('id')->all())->toBe([$challenge->id])
        ->and($submission->challenge->is($challenge))->toBeTrue()
        ->and($submission->candidate->is($candidate))->toBeTrue()
        ->and($candidate->submissions)->toHaveCount(1)
        ->and($assignment->status)->toBe(AssignmentStatus::COMPLETED)
        ->and($assignment->computed_score)->toBe(9.25)
        ->and($assignment->submission->is($submission))->toBeTrue()
        ->and($assignment->evaluator->is($evaluator))->toBeTrue()
        ->and($evaluator->evaluationAssignments)->toHaveCount(1)
        ->and($score->score)->toBe(9.5)
        ->and($score->assignment->is($assignment))->toBeTrue()
        ->and($score->criterion->is($firstCriterion))->toBeTrue();
});

it('enforces one submission per candidate per challenge', function (): void {
    $challenge = Challenge::factory()->create();
    $candidate = User::factory()->candidate()->create();

    Submission::factory()->create([
        'challenge_id' => $challenge->id,
        'candidate_id' => $candidate->id,
    ]);

    expect(fn () => Submission::factory()->create([
        'challenge_id' => $challenge->id,
        'candidate_id' => $candidate->id,
    ]))->toThrow(QueryException::class);
});

it('allows the same candidate to submit to different challenges', function (): void {
    $candidate = User::factory()->candidate()->create();
    $firstChallenge = Challenge::factory()->create();
    $secondChallenge = Challenge::factory()->create();

    Submission::factory()->create([
        'challenge_id' => $firstChallenge->id,
        'candidate_id' => $candidate->id,
    ]);

    Submission::factory()->create([
        'challenge_id' => $secondChallenge->id,
        'candidate_id' => $candidate->id,
    ]);

    expect($candidate->submissions()->count())->toBe(2);
});

it('enforces unique criterion key per challenge', function (): void {
    $challenge = Challenge::factory()->create();

    Criterion::factory()->create([
        'challenge_id' => $challenge->id,
        'key' => 'innovation',
    ]);

    expect(fn () => Criterion::factory()->create([
        'challenge_id' => $challenge->id,
        'key' => 'innovation',
    ]))->toThrow(QueryException::class);
});

it('enforces unique evaluator assignment per submission', function (): void {
    $submission = Submission::factory()->create();
    $evaluator = User::factory()->evaluator()->create();

    EvaluationAssignment::factory()
        ->forSubmission($submission)
        ->create(['evaluator_id' => $evaluator->id]);

    expect(fn () => EvaluationAssignment::factory()
        ->forSubmission($submission)
        ->create(['evaluator_id' => $evaluator->id]))
        ->toThrow(QueryException::class);
});

it('enforces unique score per criterion in an assignment', function (): void {
    $challenge = Challenge::factory()->create();
    $criterion = Criterion::factory()->create(['challenge_id' => $challenge->id]);
    $submission = Submission::factory()->create(['challenge_id' => $challenge->id]);
    $assignment = EvaluationAssignment::factory()->forSubmission($submission)->create();

    EvaluationScore::factory()->create([
        'assignment_id' => $assignment->id,
        'criterion_id' => $criterion->id,
    ]);

    expect(fn () => EvaluationScore::factory()->create([
        'assignment_id' => $assignment->id,
        'criterion_id' => $criterion->id,
    ]))->toThrow(QueryException::class);
});

it('cascades deletes when a challenge is removed', function (): void {
    $challenge = Challenge::factory()->create();
    $criterion = Criterion::factory()->create(['challenge_id' => $challenge->id]);
    $submission = Submission::factory()->create(['challenge_id' => $challenge->id]);
    $assignment = EvaluationAssignment::factory()->forSubmission($submission)->create();

    EvaluationScore::factory()->create([
        'assignment_id' => $assignment->id,
        'criterion_id' => $criterion->id,
    ]);

    $challenge->forceDelete();

    expect(Criterion::count())->toBe(0)
        ->and(Submission::count())->toBe(0)
        ->and(EvaluationAssignment::count())->toBe(0)
        ->and(EvaluationScore::count())->toBe(0);
});
