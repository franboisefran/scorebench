<?php

declare(strict_types=1);

use App\Enums\AssignmentStatus;
use App\Enums\ChallengeStatus;
use App\Enums\HomologationStatus;
use App\Enums\UserRole;
use App\Models\Challenge;
use App\Models\EvaluationAssignment;
use App\Models\Submission;
use App\Models\User;

function makeManualAllocationSetup(ChallengeStatus $status = ChallengeStatus::EVALUATING): array
{
    $admin = User::factory()->create(['role' => UserRole::ADMIN, 'email_verified_at' => now()]);
    $evaluatorA = User::factory()->create(['role' => UserRole::EVALUATOR, 'email_verified_at' => now()]);
    $evaluatorB = User::factory()->create(['role' => UserRole::EVALUATOR, 'email_verified_at' => now()]);
    $outsider = User::factory()->create(['role' => UserRole::EVALUATOR, 'email_verified_at' => now()]);
    $candidate = User::factory()->create(['role' => UserRole::CANDIDATE, 'email_verified_at' => now()]);

    $challenge = Challenge::factory()->create([
        'status' => $status,
        'evaluators_per_submission' => 2,
    ]);

    $challenge->evaluators()->attach([$evaluatorA->id, $evaluatorB->id]);

    $submission = Submission::create([
        'challenge_id' => $challenge->id,
        'candidate_id' => $candidate->id,
        'title' => 'Entrega QA Alocação Manual',
        'repository_url' => 'https://github.com/scorebench/entrega-qa',
        'submitted_at' => now(),
        'homologation_status' => HomologationStatus::APPROVED,
    ]);

    return [$admin, $evaluatorA, $evaluatorB, $outsider, $candidate, $challenge, $submission];
}

it('allows admin to manually assign, reassign, and remove pending evaluator allocations on a homologated submission', function (): void {
    [$admin, $evaluatorA, $evaluatorB, , , $challenge, $submission] = makeManualAllocationSetup();

    $this->actingAs($admin)
        ->post(route('challenges.submissions.assignments.store', [$challenge, $submission]), [
            'evaluator_id' => $evaluatorA->id,
        ])
        ->assertRedirect(route('challenges.show', $challenge));

    $assignment = EvaluationAssignment::query()
        ->where('submission_id', $submission->id)
        ->where('evaluator_id', $evaluatorA->id)
        ->first();

    expect($assignment)->not->toBeNull();
    expect($assignment->status)->toBe(AssignmentStatus::PENDING);

    $this->actingAs($admin)
        ->patch(route('challenges.submissions.assignments.update', [$challenge, $submission, $assignment]), [
            'evaluator_id' => $evaluatorB->id,
        ])
        ->assertRedirect(route('challenges.show', $challenge));

    expect($assignment->refresh()->evaluator_id)->toBe($evaluatorB->id);

    $this->actingAs($admin)
        ->delete(route('challenges.submissions.assignments.destroy', [$challenge, $submission, $assignment]))
        ->assertRedirect(route('challenges.show', $challenge));

    expect(EvaluationAssignment::query()->find($assignment->id))->toBeNull();
});

it('rejects assigning an evaluator outside the confirmed challenge board or duplicating an existing assignment', function (): void {
    [$admin, $evaluatorA, , $outsider, , $challenge, $submission] = makeManualAllocationSetup();

    $this->actingAs($admin)
        ->post(route('challenges.submissions.assignments.store', [$challenge, $submission]), [
            'evaluator_id' => $outsider->id,
        ])
        ->assertSessionHasErrors('manual_allocation');

    $this->actingAs($admin)
        ->post(route('challenges.submissions.assignments.store', [$challenge, $submission]), [
            'evaluator_id' => $evaluatorA->id,
        ])
        ->assertSessionHasNoErrors();

    $this->actingAs($admin)
        ->post(route('challenges.submissions.assignments.store', [$challenge, $submission]), [
            'evaluator_id' => $evaluatorA->id,
        ])
        ->assertSessionHasErrors('manual_allocation');
});

it('blocks reassigning or removing a completed evaluation assignment', function (): void {
    [$admin, $evaluatorA, $evaluatorB, , , $challenge, $submission] = makeManualAllocationSetup();

    $completed = EvaluationAssignment::create([
        'challenge_id' => $challenge->id,
        'submission_id' => $submission->id,
        'evaluator_id' => $evaluatorA->id,
        'status' => AssignmentStatus::COMPLETED,
        'computed_score' => 9.25,
        'completed_at' => now(),
    ]);

    $this->actingAs($admin)
        ->patch(route('challenges.submissions.assignments.update', [$challenge, $submission, $completed]), [
            'evaluator_id' => $evaluatorB->id,
        ])
        ->assertSessionHasErrors('manual_allocation');

    $this->actingAs($admin)
        ->delete(route('challenges.submissions.assignments.destroy', [$challenge, $submission, $completed]))
        ->assertSessionHasErrors('manual_allocation');

    expect($completed->refresh()->evaluator_id)->toBe($evaluatorA->id);
});

it('blocks manual allocation on non-homologated submissions or closed challenges and forbids non-admins', function (): void {
    [$admin, $evaluatorA, , , , $challenge, $submission] = makeManualAllocationSetup();

    $submission->update(['homologation_status' => HomologationStatus::PENDING]);

    $this->actingAs($admin)
        ->post(route('challenges.submissions.assignments.store', [$challenge, $submission]), [
            'evaluator_id' => $evaluatorA->id,
        ])
        ->assertSessionHasErrors('manual_allocation');

    $submission->update(['homologation_status' => HomologationStatus::APPROVED]);
    $challenge->update(['status' => ChallengeStatus::CLOSED]);

    $this->actingAs($admin)
        ->post(route('challenges.submissions.assignments.store', [$challenge, $submission]), [
            'evaluator_id' => $evaluatorA->id,
        ])
        ->assertSessionHasErrors('manual_allocation');

    $this->actingAs($evaluatorA)
        ->post(route('challenges.submissions.assignments.store', [$challenge, $submission]), [
            'evaluator_id' => $evaluatorA->id,
        ])
        ->assertForbidden();
});
