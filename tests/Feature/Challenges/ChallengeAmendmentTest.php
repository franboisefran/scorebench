<?php

declare(strict_types=1);

use App\Enums\SubmissionFormat;
use App\Models\Challenge;
use App\Models\Submission;
use App\Models\User;
use App\Notifications\ChallengeAmendmentPublished;
use Illuminate\Support\Facades\Notification;

it('publishes numbered amendments with automatic diff and notifies enrolled candidates and evaluators', function (): void {
    Notification::fake();

    $admin = User::factory()->admin()->create();
    $evaluator = User::factory()->evaluator()->create();
    $enrolledCandidate = User::factory()->candidate()->create();
    $otherCandidate = User::factory()->candidate()->create();

    $challenge = Challenge::factory()->open()->create([
        'title' => 'Desafio API Pagamentos',
        'submission_format' => SubmissionFormat::BOTH,
        'submission_deadline' => now()->addDays(3)->startOfMinute(),
        'divergence_threshold' => 15.0,
    ]);
    $challenge->evaluators()->attach($evaluator->id);
    $challenge->enrolledCandidates()->attach($enrolledCandidate->id, ['enrolled_at' => now()]);

    // 1. Alterar apenas campo interno (limiar de divergência) NÃO gera retificação nem notifica
    $this->actingAs($admin)
        ->put(route('challenges.update', $challenge), [
            'title' => $challenge->title,
            'description' => $challenge->description,
            'track' => $challenge->track,
            'difficulty' => $challenge->difficulty?->value,
            'submission_format' => SubmissionFormat::BOTH->value,
            'submission_deadline' => $challenge->submission_deadline?->toIso8601String(),
            'evaluators_per_submission' => $challenge->evaluators_per_submission,
            'divergence_threshold' => 10.0,
        ])
        ->assertRedirect(route('challenges.show', $challenge));

    expect($challenge->amendments()->count())->toBe(0);
    Notification::assertNothingSent();

    // 2. Alterar prazo de submissão sem justificativa é bloqueado
    $newDeadline = now()->addDays(5)->startOfMinute();

    $this->actingAs($admin)
        ->put(route('challenges.update', $challenge), [
            'title' => $challenge->title,
            'description' => $challenge->description,
            'track' => $challenge->track,
            'difficulty' => $challenge->difficulty?->value,
            'submission_format' => SubmissionFormat::BOTH->value,
            'submission_deadline' => $newDeadline->toIso8601String(),
            'evaluators_per_submission' => $challenge->evaluators_per_submission,
        ])
        ->assertSessionHasErrors('amendment_reason');

    // 3. Alterar prazo com justificativa publica Retificação nº 1 e notifica banca + inscritos
    $this->actingAs($admin)
        ->put(route('challenges.update', $challenge), [
            'title' => $challenge->title,
            'description' => $challenge->description,
            'track' => $challenge->track,
            'difficulty' => $challenge->difficulty?->value,
            'submission_format' => SubmissionFormat::BOTH->value,
            'submission_deadline' => $newDeadline->toIso8601String(),
            'evaluators_per_submission' => $challenge->evaluators_per_submission,
            'amendment_reason' => 'Prazo prorrogado em 48 horas a pedido dos participantes.',
        ])
        ->assertRedirect(route('challenges.show', $challenge));

    $amendment = $challenge->amendments()->firstOrFail();

    expect($amendment->number)->toBe(1)
        ->and($amendment->reason)->toBe('Prazo prorrogado em 48 horas a pedido dos participantes.')
        ->and($amendment->changes)->toHaveCount(1)
        ->and($amendment->changes[0]['field'])->toBe('submission_deadline');

    Notification::assertSentTo([$evaluator, $enrolledCandidate], ChallengeAmendmentPublished::class);
    Notification::assertNotSentTo($otherCandidate, ChallengeAmendmentPublished::class);
    Notification::assertNotSentTo($admin, ChallengeAmendmentPublished::class);
});

it('notifies only evaluators and submitting candidates in evaluating status and marks in-app notifications as read', function (): void {
    $admin = User::factory()->admin()->create();
    $evaluator = User::factory()->evaluator()->create();
    $submittedCandidate = User::factory()->candidate()->create();
    $enrolledOnlyCandidate = User::factory()->candidate()->create();

    $challenge = Challenge::factory()->evaluating()->create([
        'title' => 'Desafio em Avaliação',
        'submission_format' => SubmissionFormat::BOTH,
    ]);
    $challenge->evaluators()->attach($evaluator->id);
    $challenge->enrolledCandidates()->attach($submittedCandidate->id, ['enrolled_at' => now()]);
    $challenge->enrolledCandidates()->attach($enrolledOnlyCandidate->id, ['enrolled_at' => now()]);

    Submission::factory()->create([
        'challenge_id' => $challenge->id,
        'candidate_id' => $submittedCandidate->id,
    ]);

    $this->actingAs($admin)
        ->put(route('challenges.update', $challenge), [
            'title' => 'Desafio em Avaliação (Edital Atualizado)',
            'description' => $challenge->description,
            'submission_format' => SubmissionFormat::BOTH->value,
            'evaluators_per_submission' => $challenge->evaluators_per_submission,
            'amendment_reason' => 'Correção no título oficial do edital.',
        ])
        ->assertRedirect(route('challenges.show', $challenge));

    expect($evaluator->unreadNotifications()->count())->toBe(1)
        ->and($submittedCandidate->unreadNotifications()->count())->toBe(1)
        ->and($enrolledOnlyCandidate->unreadNotifications()->count())->toBe(0);

    $notification = $submittedCandidate->unreadNotifications()->firstOrFail();

    $this->actingAs($submittedCandidate)
        ->post(route('notifications.read', $notification->id))
        ->assertRedirect();

    expect($submittedCandidate->fresh()->unreadNotifications()->count())->toBe(0);
});
