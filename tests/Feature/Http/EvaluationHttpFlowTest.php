<?php

declare(strict_types=1);

use App\Enums\AssignmentStatus;
use App\Enums\ChallengeStatus;
use App\Models\Challenge;
use App\Models\Criterion;
use App\Models\EvaluationAssignment;
use App\Models\Submission;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

it('allows a candidate to submit once and enforces submission view permissions', function (): void {
    $admin = User::factory()->admin()->create();
    $candidate = User::factory()->candidate()->create();
    $otherCandidate = User::factory()->candidate()->create();
    $assignedEvaluator = User::factory()->evaluator()->create();
    $unassignedEvaluator = User::factory()->evaluator()->create();

    $challenge = Challenge::factory()->open()->create();
    $challenge->enrolledCandidates()->attach($candidate->id, ['enrolled_at' => now()]);

    $this->actingAs($assignedEvaluator)
        ->post(route('challenges.submissions.store', $challenge), [
            'title' => 'Tentativa de avaliador',
        ])
        ->assertForbidden();

    $this->actingAs($candidate)
        ->post(route('challenges.submissions.store', $challenge), [
            'title' => 'Implementação ScoreBench',
            'repository_url' => 'https://github.com/example/scorebench-entry',
            'notes' => 'Inclui parser de fórmulas e testes de contrato',
        ])
        ->assertRedirect(route('challenges.show', $challenge));

    $submission = Submission::where('challenge_id', $challenge->id)
        ->where('candidate_id', $candidate->id)
        ->firstOrFail();

    // Segunda tentativa do mesmo candidato é bloqueada pela policy
    $this->actingAs($candidate)
        ->post(route('challenges.submissions.store', $challenge), [
            'title' => 'Segunda entrega',
        ])
        ->assertForbidden();

    EvaluationAssignment::factory()
        ->forSubmission($submission)
        ->create(['evaluator_id' => $assignedEvaluator->id]);

    $this->actingAs($admin)->get(route('submissions.show', $submission))->assertOk();
    $this->actingAs($candidate)->get(route('submissions.show', $submission))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('submissions/show')
            ->where('submission.id', $submission->id));
    $this->actingAs($assignedEvaluator)->get(route('submissions.show', $submission))->assertOk();
    $this->actingAs($otherCandidate)->get(route('submissions.show', $submission))->assertForbidden();
    $this->actingAs($unassignedEvaluator)->get(route('submissions.show', $submission))->assertForbidden();
});

it('allows only admin to trigger evaluator allocation and returns validation errors when pool is insufficient', function (): void {
    $admin = User::factory()->admin()->create();
    $evaluator = User::factory()->evaluator()->create();
    $secondEvaluator = User::factory()->evaluator()->create();

    $challenge = Challenge::factory()->open()->create([
        'evaluators_per_submission' => 2,
    ]);

    Submission::factory()->create(['challenge_id' => $challenge->id]);
    $challenge->evaluators()->attach($evaluator->id);

    $this->actingAs($evaluator)
        ->post(route('challenges.allocate', $challenge))
        ->assertForbidden();

    // Apenas 1 avaliador para 2 necessários -> erro de validação em allocation
    $this->actingAs($admin)
        ->post(route('challenges.allocate', $challenge))
        ->assertSessionHasErrors('allocation');

    expect($challenge->fresh()->status)->toBe(ChallengeStatus::OPEN);

    // Vincula o segundo avaliador e tenta novamente
    $challenge->evaluators()->attach($secondEvaluator->id);

    $this->actingAs($admin)
        ->post(route('challenges.allocate', $challenge))
        ->assertRedirect(route('challenges.show', $challenge));

    expect($challenge->fresh()->status)->toBe(ChallengeStatus::EVALUATING)
        ->and($challenge->assignments()->count())->toBe(2);
});

it('lets assigned evaluators list, inspect and submit evaluations while blocking unauthorized users', function (): void {
    $admin = User::factory()->admin()->create();
    $evaluator = User::factory()->evaluator()->create();
    $otherEvaluator = User::factory()->evaluator()->create();
    $candidate = User::factory()->candidate()->create();

    $challenge = Challenge::factory()->evaluating()->create([
        'formula' => '(architecture * 0.6) + (code * 0.4)',
    ]);

    Criterion::factory()->create([
        'challenge_id' => $challenge->id,
        'key' => 'architecture',
        'min_score' => 0,
        'max_score' => 10,
        'sort_order' => 1,
    ]);

    Criterion::factory()->create([
        'challenge_id' => $challenge->id,
        'key' => 'code',
        'min_score' => 0,
        'max_score' => 10,
        'sort_order' => 2,
    ]);

    $submission = Submission::factory()->create([
        'challenge_id' => $challenge->id,
        'candidate_id' => $candidate->id,
    ]);

    $assignment = EvaluationAssignment::factory()
        ->forSubmission($submission)
        ->create(['evaluator_id' => $evaluator->id]);

    $this->actingAs($candidate)->get(route('evaluations.index'))->assertForbidden();

    $this->actingAs($evaluator)
        ->get(route('evaluations.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('evaluations/index')
            ->has('assignments', 1)
            ->where('assignments.0.id', $assignment->id));

    $this->actingAs($otherEvaluator)
        ->get(route('evaluations.show', $assignment))
        ->assertForbidden();

    $this->actingAs($admin)
        ->get(route('evaluations.show', $assignment))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('evaluations/show')
            ->where('canEvaluate', false));

    // Nota fora do intervalo retorna erro de validação sem concluir avaliação
    $this->actingAs($evaluator)
        ->post(route('evaluations.submit', $assignment), [
            'scores' => ['architecture' => 12, 'code' => 8],
        ])
        ->assertSessionHasErrors('scores');

    expect($assignment->fresh()->status)->toBe(AssignmentStatus::PENDING);

    // Envio válido
    $this->actingAs($evaluator)
        ->post(route('evaluations.submit', $assignment), [
            'scores' => ['architecture' => 9.0, 'code' => 8.0],
            'comments' => ['architecture' => 'Boa separação de camadas'],
            'feedback' => 'Entrega sólida e bem testada',
        ])
        ->assertRedirect(route('evaluations.show', $assignment));

    $assignment->refresh();

    expect($assignment->status)->toBe(AssignmentStatus::COMPLETED)
        ->and($assignment->computed_score)->toBe(8.6)
        ->and($assignment->feedback)->toBe('Entrega sólida e bem testada')
        ->and($assignment->scores()->count())->toBe(2);

    // Reenvio bloqueado pela policy após conclusão
    $this->actingAs($evaluator)
        ->post(route('evaluations.submit', $assignment), [
            'scores' => ['architecture' => 10, 'code' => 10],
        ])
        ->assertForbidden();
});

it('serves deterministic ranking via http respecting role and challenge status', function (): void {
    $admin = User::factory()->admin()->create();
    $assignedEvaluator = User::factory()->evaluator()->create();
    $unassignedEvaluator = User::factory()->evaluator()->create();
    $firstCandidate = User::factory()->candidate()->create();
    $secondCandidate = User::factory()->candidate()->create();

    $challenge = Challenge::factory()->evaluating()->create([
        'formula' => '(architecture * 0.5) + (code * 0.5)',
        'evaluators_per_submission' => 1,
    ]);

    Criterion::factory()->create([
        'challenge_id' => $challenge->id,
        'key' => 'architecture',
        'sort_order' => 1,
    ]);

    Criterion::factory()->create([
        'challenge_id' => $challenge->id,
        'key' => 'code',
        'sort_order' => 2,
    ]);

    $challenge->evaluators()->attach($assignedEvaluator->id);

    $firstSubmission = Submission::factory()->create([
        'challenge_id' => $challenge->id,
        'candidate_id' => $firstCandidate->id,
    ]);

    $secondSubmission = Submission::factory()->create([
        'challenge_id' => $challenge->id,
        'candidate_id' => $secondCandidate->id,
    ]);

    $firstAssignment = EvaluationAssignment::factory()
        ->forSubmission($firstSubmission)
        ->create(['evaluator_id' => $assignedEvaluator->id]);

    $secondAssignment = EvaluationAssignment::factory()
        ->forSubmission($secondSubmission)
        ->create(['evaluator_id' => $assignedEvaluator->id]);

    // Ambas empatam em 8.0, mas a segunda tem maior nota em architecture (sort_order 1)
    $this->actingAs($assignedEvaluator)->post(route('evaluations.submit', $firstAssignment), [
        'scores' => ['architecture' => 7.0, 'code' => 9.0],
    ])->assertRedirect();

    $this->actingAs($assignedEvaluator)->post(route('evaluations.submit', $secondAssignment), [
        'scores' => ['architecture' => 9.0, 'code' => 7.0],
    ])->assertRedirect();

    // Enquanto está em avaliação: admin e avaliador vinculado veem; candidato e avaliador não vinculado recebem 403
    $this->actingAs($firstCandidate)->get(route('challenges.ranking', $challenge))->assertForbidden();
    $this->actingAs($unassignedEvaluator)->get(route('challenges.ranking', $challenge))->assertForbidden();
    $this->actingAs($assignedEvaluator)->get(route('challenges.ranking', $challenge))->assertOk();

    // Encerra o desafio -> candidato passa a enxergar o ranking final ordenado
    $this->actingAs($admin)
        ->patch(route('challenges.status.update', $challenge), ['status' => ChallengeStatus::CLOSED->value])
        ->assertRedirect();

    $this->actingAs($firstCandidate)
        ->get(route('challenges.ranking', $challenge))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('challenges/ranking')
            ->has('ranking', 2)
            ->where('ranking.0.position', 1)
            ->where('ranking.0.submission_id', $secondSubmission->id)
            ->where('ranking.0.final_score', 8)
            ->where('ranking.1.position', 2)
            ->where('ranking.1.submission_id', $firstSubmission->id)
            ->where('ranking.1.final_score', 8));

    it('returns a validation error when trying to allocate evaluators without approved submissions', function (): void {
        $admin = User::factory()->admin()->create();
        $evaluator = User::factory()->evaluator()->create();

        $challenge = Challenge::factory()->open()->create([
            'evaluators_per_submission' => 1,
        ]);
        $challenge->evaluators()->attach($evaluator->id);

        $this->actingAs($admin)
            ->post(route('challenges.allocate', $challenge))
            ->assertSessionHasErrors('allocation');

        expect($challenge->fresh()->status)->toBe(ChallengeStatus::OPEN);
    });
});
