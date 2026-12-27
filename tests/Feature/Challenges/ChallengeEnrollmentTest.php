<?php

declare(strict_types=1);

use App\Enums\SubmissionFormat;
use App\Models\Challenge;
use App\Models\User;

it('requires candidate enrollment before submitting and allows 1-click enrollment and cancellation', function (): void {
    $candidate = User::factory()->candidate()->create();
    $evaluator = User::factory()->evaluator()->create();
    $admin = User::factory()->admin()->create();

    $challenge = Challenge::factory()->open()->create([
        'submission_format' => SubmissionFormat::BOTH,
    ]);
    $challenge->evaluators()->attach($evaluator->id);

    // 1. Sem inscrição, envio é bloqueado (403 pela SubmissionPolicy)
    $this->actingAs($candidate)
        ->post(route('challenges.submissions.store', $challenge), [
            'title' => 'Tentativa sem inscrição',
            'repository_url' => 'https://github.com/example/sem-inscricao',
        ])
        ->assertForbidden();

    // 2. Avaliador e admin não podem se inscrever
    $this->actingAs($evaluator)
        ->post(route('challenges.enrollment.store', $challenge))
        ->assertForbidden();

    $this->actingAs($admin)
        ->post(route('challenges.enrollment.store', $challenge))
        ->assertForbidden();

    // 3. Candidato se inscreve em 1 clique e consegue cancelar antes de submeter
    $this->actingAs($candidate)
        ->post(route('challenges.enrollment.store', $challenge))
        ->assertRedirect(route('challenges.show', $challenge));

    expect($challenge->isCandidateEnrolled($candidate))->toBeTrue();

    $this->actingAs($candidate)
        ->delete(route('challenges.enrollment.destroy', $challenge))
        ->assertRedirect(route('challenges.show', $challenge));

    expect($challenge->isCandidateEnrolled($candidate))->toBeFalse();

    // 4. Inscreve novamente, submete entrega e não consegue mais cancelar inscrição
    $this->actingAs($candidate)
        ->post(route('challenges.enrollment.store', $challenge))
        ->assertRedirect(route('challenges.show', $challenge));

    $this->actingAs($candidate)
        ->post(route('challenges.submissions.store', $challenge), [
            'title' => 'Entrega com inscrição confirmada',
            'repository_url' => 'https://github.com/example/com-inscricao',
        ])
        ->assertRedirect(route('challenges.show', $challenge));

    $this->actingAs($candidate)
        ->delete(route('challenges.enrollment.destroy', $challenge))
        ->assertSessionHasErrors('enrollment');

    expect($challenge->isCandidateEnrolled($candidate))->toBeTrue();
});

it('blocks enrollment when challenge is not open or past submission deadline', function (): void {
    $candidate = User::factory()->candidate()->create();

    $expiredChallenge = Challenge::factory()->open()->create([
        'submission_deadline' => now()->subHour(),
    ]);

    $this->actingAs($candidate)
        ->post(route('challenges.enrollment.store', $expiredChallenge))
        ->assertSessionHasErrors('enrollment');

    $closedChallenge = Challenge::factory()->closed()->create();

    $this->actingAs($candidate)
        ->post(route('challenges.enrollment.store', $closedChallenge))
        ->assertSessionHasErrors('enrollment');
});
