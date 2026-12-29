<?php

declare(strict_types=1);

use App\Enums\ChallengeStatus;
use App\Mail\EvaluatorInvitationMail;
use App\Models\Challenge;
use App\Models\User;
use Illuminate\Support\Facades\Mail;
use Inertia\Testing\AssertableInertia as Assert;

it('lists challenges according to user role', function (): void {
    $admin = User::factory()->admin()->create();
    $assignedEvaluator = User::factory()->evaluator()->create();
    $candidate = User::factory()->candidate()->create();

    $draft = Challenge::factory()->create(['status' => ChallengeStatus::DRAFT]);
    $assignedOpen = Challenge::factory()->open()->create();
    $unassignedOpen = Challenge::factory()->open()->create();

    $assignedOpen->evaluators()->attach($assignedEvaluator->id);

    $this->actingAs($admin)
        ->get(route('challenges.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('challenges/index')
            ->where('canCreate', true)
            ->has('challenges.data', 3)
            ->where('challenges.meta.total', 3));

    $this->actingAs($assignedEvaluator)
        ->get(route('challenges.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('challenges/index')
            ->where('canCreate', false)
            ->has('challenges.data', 1)
            ->where('challenges.data.0.id', $assignedOpen->id));

    $this->actingAs($candidate)
        ->get(route('challenges.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('challenges/index')
            ->where('canCreate', false)
            ->has('challenges.data', 2)
            ->where('challenges.meta.total', 2));
});

it('allows admin to create a draft challenge with validated formula, criteria, and evaluator invitations', function (): void {
    Mail::fake();

    $admin = User::factory()->admin()->create();
    $evaluators = User::factory()->evaluator()->count(2)->create();

    $response = $this->actingAs($admin)->post(route('challenges.store'), [
        'title' => 'Desafio Arquitetura Distribuída',
        'description' => 'Avaliação prática de sistemas concorrentes',
        'formula' => '(architecture * 0.6) + (tests * 0.4)',
        'evaluators_per_submission' => 2,
        'invitation_deadline' => now()->addDays(3)->format('Y-m-d\TH:i'),
        'criteria' => [
            ['name' => 'Arquitetura', 'key' => 'architecture', 'min_score' => 0, 'max_score' => 10, 'sort_order' => 1],
            ['name' => 'Testes', 'key' => 'tests', 'min_score' => 0, 'max_score' => 10, 'sort_order' => 2],
        ],
        'evaluator_ids' => $evaluators->pluck('id')->all(),
        'external_invitations' => [
            ['name' => 'Convidada Externa', 'email' => 'convidada@banca.dev'],
        ],
    ]);

    $challenge = Challenge::where('slug', 'desafio-arquitetura-distribuida')->first();

    expect($challenge)->not->toBeNull()
        ->and($challenge->status)->toBe(ChallengeStatus::DRAFT)
        ->and($challenge->invitation_deadline)->not->toBeNull()
        ->and($challenge->criteria)->toHaveCount(2)
        ->and($challenge->evaluators)->toHaveCount(0)
        ->and($challenge->invitations)->toHaveCount(3);

    Mail::assertQueued(EvaluatorInvitationMail::class, 3);

    $response->assertRedirect(route('challenges.show', $challenge));
});

it('returns a validation error when storing a challenge with an invalid formula', function (): void {
    $admin = User::factory()->admin()->create();

    $this->actingAs($admin)
        ->post(route('challenges.store'), [
            'title' => 'Desafio Fórmula Inválida',
            'formula' => '(code + nonexistent) / 2',
            'evaluators_per_submission' => 2,
            'criteria' => [
                ['name' => 'Código', 'key' => 'code', 'min_score' => 0, 'max_score' => 10],
            ],
        ])
        ->assertSessionHasErrors('formula');

    expect(Challenge::count())->toBe(0);
});

it('forbids non-admin users from accessing challenge creation or storing challenges', function (): void {
    $evaluator = User::factory()->evaluator()->create();
    $candidate = User::factory()->candidate()->create();

    foreach ([$evaluator, $candidate] as $user) {
        $this->actingAs($user)
            ->get(route('challenges.create'))
            ->assertForbidden();

        $this->actingAs($user)
            ->post(route('challenges.store'), [
                'title' => 'Tentativa sem permissão',
                'formula' => 'code',
                'evaluators_per_submission' => 1,
                'criteria' => [
                    ['name' => 'Código', 'key' => 'code', 'min_score' => 0, 'max_score' => 10],
                ],
            ])
            ->assertForbidden();
    }
});

it('enforces view authorization on challenge detail page', function (): void {
    $admin = User::factory()->admin()->create();
    $assignedEvaluator = User::factory()->evaluator()->create();
    $unassignedEvaluator = User::factory()->evaluator()->create();
    $candidate = User::factory()->candidate()->create();

    $draft = Challenge::factory()->create(['status' => ChallengeStatus::DRAFT]);
    $open = Challenge::factory()->open()->create();
    $open->evaluators()->attach($assignedEvaluator->id);

    $this->actingAs($admin)->get(route('challenges.show', $draft))->assertOk();
    $this->actingAs($candidate)->get(route('challenges.show', $draft))->assertForbidden();

    $this->actingAs($candidate)
        ->get(route('challenges.show', $open))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('challenges/show')
            ->where('permissions.canEnroll', true)
            ->where('permissions.canSubmit', false)
            ->where('permissions.canUpdate', false)
            ->where('permissions.canViewRanking', false));

    $this->actingAs($assignedEvaluator)->get(route('challenges.show', $open))->assertOk();
    $this->actingAs($unassignedEvaluator)->get(route('challenges.show', $open))->assertForbidden();
});

it('transitions challenge status along valid steps and enforces board readiness before opening', function (): void {
    $admin = User::factory()->admin()->create();
    $candidate = User::factory()->candidate()->create();
    $evaluators = User::factory()->evaluator()->count(2)->create();
    $challenge = Challenge::factory()->create([
        'status' => ChallengeStatus::DRAFT,
        'evaluators_per_submission' => 2,
    ]);

    $this->actingAs($candidate)
        ->patch(route('challenges.status.update', $challenge), ['status' => ChallengeStatus::OPEN->value])
        ->assertForbidden();

    // Sem banca confirmada suficiente, não permite abrir
    $this->actingAs($admin)
        ->patch(route('challenges.status.update', $challenge), ['status' => ChallengeStatus::OPEN->value])
        ->assertSessionHasErrors('status');

    expect($challenge->fresh()->status)->toBe(ChallengeStatus::DRAFT);

    // Com a banca mínima confirmada e sem convites pendentes, permite abrir
    $challenge->evaluators()->attach($evaluators->pluck('id')->all());

    $this->actingAs($admin)
        ->patch(route('challenges.status.update', $challenge), ['status' => ChallengeStatus::OPEN->value])
        ->assertRedirect(route('challenges.show', $challenge));

    expect($challenge->fresh()->status)->toBe(ChallengeStatus::OPEN);

    $this->actingAs($admin)
        ->patch(route('challenges.status.update', $challenge), [
            'status' => ChallengeStatus::CLOSED->value,
            'confirmation_slug' => $challenge->slug,
        ])
        ->assertRedirect(route('challenges.show', $challenge));

    expect($challenge->fresh()->status)->toBe(ChallengeStatus::CLOSED);

    $this->actingAs($admin)
        ->patch(route('challenges.status.update', $challenge), ['status' => ChallengeStatus::OPEN->value])
        ->assertSessionHasErrors('status');

    expect($challenge->fresh()->status)->toBe(ChallengeStatus::CLOSED);
});
