<?php

declare(strict_types=1);

use App\Enums\ChallengeStatus;
use App\Models\Challenge;
use App\Models\EvaluationAssignment;
use App\Models\Submission;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

test('guests are redirected to the login page', function (): void {
    $this->get('/dashboard')->assertRedirect('/login');
});

test('authenticated users can visit the dashboard', function (): void {
    $this->actingAs(User::factory()->create());

    $this->get('/dashboard')->assertOk();
});

test('dashboard renders role-specific metrics and scoped records', function (): void {
    $admin = User::factory()->admin()->create();
    $evaluator = User::factory()->evaluator()->create();
    $candidate = User::factory()->candidate()->create();

    $draft = Challenge::factory()->create(['status' => ChallengeStatus::DRAFT]);
    $open = Challenge::factory()->open()->create();
    $evaluating = Challenge::factory()->evaluating()->create();
    $evaluating->evaluators()->attach($evaluator->id);

    $submission = Submission::factory()->create([
        'challenge_id' => $evaluating->id,
        'candidate_id' => $candidate->id,
    ]);

    $assignment = EvaluationAssignment::factory()
        ->forSubmission($submission)
        ->create(['evaluator_id' => $evaluator->id]);

    $this->actingAs($admin)
        ->get('/dashboard')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('dashboard')
            ->where('role', 'admin')
            ->where('stats.total_challenges', 3)
            ->where('stats.open_challenges', 1)
            ->where('stats.evaluating_challenges', 1)
            ->where('stats.pending_evaluations', 1)
            ->has('recentChallenges', 3)
            ->has('pendingAssignments', 1));

    $this->actingAs($evaluator)
        ->get('/dashboard')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('dashboard')
            ->where('role', 'evaluator')
            ->where('stats.linked_challenges', 1)
            ->where('stats.pending_evaluations', 1)
            ->where('stats.completed_evaluations', 0)
            ->has('recentChallenges', 1)
            ->where('pendingAssignments.0.id', $assignment->id));

    $this->actingAs($candidate)
        ->get('/dashboard')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('dashboard')
            ->where('role', 'candidate')
            ->where('stats.open_challenges', 1)
            ->where('stats.my_submissions', 1)
            ->has('recentChallenges', 2)
            ->has('mySubmissions', 1)
            ->where('mySubmissions.0.id', $submission->id));
});
