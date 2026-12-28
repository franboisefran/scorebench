<?php

declare(strict_types=1);

use App\Enums\ChallengeStatus;
use App\Models\Challenge;
use App\Models\EvaluationAssignment;
use App\Models\Submission;
use App\Models\User;

it('enforces challenge permissions by role and status', function (): void {
    $admin = User::factory()->admin()->create();
    $assignedEvaluator = User::factory()->evaluator()->create();
    $otherEvaluator = User::factory()->evaluator()->create();
    $candidate = User::factory()->candidate()->create();

    $draft = Challenge::factory()->create(['status' => ChallengeStatus::DRAFT]);
    $open = Challenge::factory()->open()->create();
    $evaluating = Challenge::factory()->evaluating()->create();
    $closed = Challenge::factory()->closed()->create();

    foreach ([$draft, $open, $evaluating, $closed] as $challenge) {
        $challenge->evaluators()->attach($assignedEvaluator->id);
    }

    expect($admin->can('create', Challenge::class))->toBeTrue()
        ->and($admin->can('allocate', $open))->toBeTrue()
        ->and($admin->can('view', $draft))->toBeTrue()
        ->and($admin->can('viewRanking', $open))->toBeTrue();

    expect($assignedEvaluator->can('create', Challenge::class))->toBeFalse()
        ->and($assignedEvaluator->can('allocate', $open))->toBeFalse()
        ->and($assignedEvaluator->can('view', $draft))->toBeTrue()
        ->and($assignedEvaluator->can('view', $open))->toBeTrue()
        ->and($assignedEvaluator->can('viewRanking', $open))->toBeFalse()
        ->and($assignedEvaluator->can('viewRanking', $evaluating))->toBeTrue()
        ->and($assignedEvaluator->can('viewRanking', $closed))->toBeTrue();

    expect($otherEvaluator->can('view', $draft))->toBeFalse()
        ->and($otherEvaluator->can('view', $open))->toBeFalse()
        ->and($otherEvaluator->can('viewRanking', $closed))->toBeFalse();

    expect($candidate->can('create', Challenge::class))->toBeFalse()
        ->and($candidate->can('view', $draft))->toBeFalse()
        ->and($candidate->can('view', $open))->toBeTrue()
        ->and($candidate->can('viewRanking', $evaluating))->toBeFalse()
        ->and($candidate->can('viewRanking', $closed))->toBeTrue();
});

it('enforces submission create and view permissions', function (): void {
    $admin = User::factory()->admin()->create();
    $ownerCandidate = User::factory()->candidate()->create();
    $otherCandidate = User::factory()->candidate()->create();
    $assignedEvaluator = User::factory()->evaluator()->create();
    $otherEvaluator = User::factory()->evaluator()->create();

    $openChallenge = Challenge::factory()->open()->create();
    $closedChallenge = Challenge::factory()->closed()->create();

    expect($ownerCandidate->can('enroll', $openChallenge))->toBeTrue()
        ->and($ownerCandidate->can('create', [Submission::class, $openChallenge]))->toBeFalse();

    $openChallenge->enrolledCandidates()->attach($ownerCandidate->id, ['enrolled_at' => now()]);

    expect($ownerCandidate->can('create', [Submission::class, $openChallenge]))->toBeTrue()
        ->and($ownerCandidate->can('create', [Submission::class, $closedChallenge]))->toBeFalse()
        ->and($assignedEvaluator->can('create', [Submission::class, $openChallenge]))->toBeFalse()
        ->and($admin->can('create', [Submission::class, $openChallenge]))->toBeFalse();

    $submission = Submission::factory()->create([
        'challenge_id' => $openChallenge->id,
        'candidate_id' => $ownerCandidate->id,
    ]);

    EvaluationAssignment::factory()
        ->forSubmission($submission)
        ->create(['evaluator_id' => $assignedEvaluator->id]);

    expect($ownerCandidate->can('create', [Submission::class, $openChallenge]))->toBeFalse()
        ->and($admin->can('view', $submission))->toBeTrue()
        ->and($ownerCandidate->can('view', $submission))->toBeTrue()
        ->and($otherCandidate->can('view', $submission))->toBeFalse()
        ->and($assignedEvaluator->can('view', $submission))->toBeTrue()
        ->and($otherEvaluator->can('view', $submission))->toBeFalse();
});

it('enforces evaluation assignment permissions by owner, assignment status and challenge status', function (): void {
    $admin = User::factory()->admin()->create();
    $evaluator = User::factory()->evaluator()->create();
    $otherEvaluator = User::factory()->evaluator()->create();

    $evaluatingChallenge = Challenge::factory()->evaluating()->create();
    $submission = Submission::factory()->create(['challenge_id' => $evaluatingChallenge->id]);

    $pendingAssignment = EvaluationAssignment::factory()
        ->forSubmission($submission)
        ->create(['evaluator_id' => $evaluator->id]);

    $completedAssignment = EvaluationAssignment::factory()
        ->forSubmission($submission)
        ->completed(9.0)
        ->create(['evaluator_id' => $otherEvaluator->id]);

    $closedChallenge = Challenge::factory()->closed()->create();
    $closedSubmission = Submission::factory()->create(['challenge_id' => $closedChallenge->id]);
    $closedAssignment = EvaluationAssignment::factory()
        ->forSubmission($closedSubmission)
        ->create(['evaluator_id' => $evaluator->id]);

    expect($admin->can('view', $pendingAssignment))->toBeTrue()
        ->and($admin->can('evaluate', $pendingAssignment))->toBeFalse()
        ->and($evaluator->can('view', $pendingAssignment))->toBeTrue()
        ->and($evaluator->can('evaluate', $pendingAssignment))->toBeTrue()
        ->and($otherEvaluator->can('view', $pendingAssignment))->toBeFalse()
        ->and($otherEvaluator->can('evaluate', $pendingAssignment))->toBeFalse()
        ->and($otherEvaluator->can('evaluate', $completedAssignment))->toBeFalse()
        ->and($evaluator->can('evaluate', $closedAssignment))->toBeFalse();
});

it('denies evaluation and certificate download safely when parent challenge is soft-deleted', function (): void {
    $admin = User::factory()->admin()->create();
    $evaluator = User::factory()->evaluator()->create();
    $candidate = User::factory()->candidate()->create();

    $challenge = Challenge::factory()->evaluating()->create(['created_by' => $admin->id]);
    $submission = Submission::factory()->for($challenge)->for($candidate, 'candidate')->create();
    $assignment = EvaluationAssignment::factory()->forSubmission($submission)->create([
        'evaluator_id' => $evaluator->id,
    ]);

    $challenge->delete();

    expect($evaluator->can('evaluate', $assignment->fresh()))->toBeFalse()
        ->and($candidate->can('downloadCertificate', $submission->fresh()))->toBeFalse()
        ->and($admin->can('downloadCertificate', $submission->fresh()))->toBeFalse();
});
