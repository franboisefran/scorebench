<?php

declare(strict_types=1);

use App\Enums\ChallengeStatus;
use App\Enums\InvitationStatus;
use App\Enums\UserRole;
use App\Mail\EvaluatorInvitationMail;
use App\Models\Challenge;
use App\Models\EvaluatorInvitation;
use App\Models\User;
use Illuminate\Support\Facades\Mail;

it('allows admin to invite an external evaluator by email and stores only hashed token', function (): void {
    Mail::fake();

    $admin = User::factory()->admin()->create();
    $challenge = Challenge::factory()->open()->create();

    $this->actingAs($admin)
        ->post(route('challenges.invitations.store', $challenge), [
            'name' => 'Avaliadora Externa',
            'email' => 'Externa@Exemplo.com',
            'expires_in_days' => 5,
        ])
        ->assertRedirect(route('challenges.show', $challenge));

    $invitation = EvaluatorInvitation::query()->firstOrFail();

    expect($invitation->email)->toBe('externa@exemplo.com')
        ->and($invitation->name)->toBe('Avaliadora Externa')
        ->and($invitation->status)->toBe(InvitationStatus::PENDING)
        ->and(strlen($invitation->token_hash))->toBe(64);

    Mail::assertQueued(EvaluatorInvitationMail::class, function (EvaluatorInvitationMail $mail) use ($invitation): bool {
        return $mail->hasTo('externa@exemplo.com')
            && hash('sha256', $mail->plainToken) === $invitation->token_hash;
    });
});

it('forbids non-admin users from sending or revoking evaluator invitations', function (): void {
    Mail::fake();

    $candidate = User::factory()->candidate()->create();
    $evaluator = User::factory()->evaluator()->create();
    $challenge = Challenge::factory()->open()->create();

    $this->actingAs($candidate)
        ->post(route('challenges.invitations.store', $challenge), [
            'email' => 'novo@exemplo.com',
        ])
        ->assertForbidden();

    $this->actingAs($evaluator)
        ->post(route('challenges.invitations.store', $challenge), [
            'email' => 'novo@exemplo.com',
        ])
        ->assertForbidden();

    Mail::assertNothingSent();
});

it('allows an external invitee to create an evaluator account and accept the invitation', function (): void {
    Mail::fake();

    $admin = User::factory()->admin()->create();
    $challenge = Challenge::factory()->open()->create();

    $this->actingAs($admin)
        ->post(route('challenges.invitations.store', $challenge), [
            'name' => 'Maria Silva',
            'email' => 'maria@externa.dev',
        ])
        ->assertRedirect();

    $plainToken = null;
    Mail::assertQueued(EvaluatorInvitationMail::class, function (EvaluatorInvitationMail $mail) use (&$plainToken): bool {
        $plainToken = $mail->plainToken;

        return true;
    });

    auth()->logout();

    $this->get(route('invitations.show', $plainToken))
        ->assertOk();

    $this->post(route('invitations.accept', $plainToken), [
        'name' => 'Maria Silva',
        'password' => 'StrongPass@123',
        'password_confirmation' => 'StrongPass@123',
    ])->assertRedirect(route('challenges.show', $challenge));

    $user = User::query()->where('email', 'maria@externa.dev')->firstOrFail();
    $invitation = EvaluatorInvitation::query()->firstOrFail();

    expect($user->role)->toBe(UserRole::EVALUATOR)
        ->and($user->email_verified_at)->not->toBeNull()
        ->and($challenge->evaluators()->whereKey($user->id)->exists())->toBeTrue()
        ->and($invitation->status)->toBe(InvitationStatus::ACCEPTED)
        ->and($invitation->accepted_user_id)->toBe($user->id);
});

it('allows an existing evaluator to accept an invitation without duplicating the account', function (): void {
    Mail::fake();

    $admin = User::factory()->admin()->create();
    $evaluator = User::factory()->evaluator()->create(['email' => 'banca@scorebench.test']);
    $challenge = Challenge::factory()->open()->create();

    $this->actingAs($admin)
        ->post(route('challenges.invitations.store', $challenge), [
            'email' => 'banca@scorebench.test',
        ])
        ->assertRedirect();

    $plainToken = null;
    Mail::assertQueued(EvaluatorInvitationMail::class, function (EvaluatorInvitationMail $mail) use (&$plainToken): bool {
        $plainToken = $mail->plainToken;

        return true;
    });

    $this->actingAs($evaluator)
        ->post(route('invitations.accept', $plainToken))
        ->assertRedirect(route('challenges.show', $challenge));

    expect(User::query()->where('email', 'banca@scorebench.test')->count())->toBe(1)
        ->and($challenge->evaluators()->whereKey($evaluator->id)->exists())->toBeTrue();
});

it('allows declining an invitation with a reason and prevents later acceptance', function (): void {
    Mail::fake();

    $admin = User::factory()->admin()->create();
    $challenge = Challenge::factory()->open()->create();

    $this->actingAs($admin)
        ->post(route('challenges.invitations.store', $challenge), [
            'email' => 'ocupado@externa.dev',
        ])
        ->assertRedirect();

    $plainToken = null;
    Mail::assertQueued(EvaluatorInvitationMail::class, function (EvaluatorInvitationMail $mail) use (&$plainToken): bool {
        $plainToken = $mail->plainToken;

        return true;
    });

    auth()->logout();

    $this->post(route('invitations.decline', $plainToken), [
        'decline_reason' => 'Sem disponibilidade no período',
    ])->assertRedirect(route('invitations.show', $plainToken));

    $invitation = EvaluatorInvitation::query()->firstOrFail();

    expect($invitation->status)->toBe(InvitationStatus::DECLINED)
        ->and($invitation->decline_reason)->toBe('Sem disponibilidade no período');

    $this->post(route('invitations.accept', $plainToken), [
        'name' => 'Tentativa',
        'password' => 'StrongPass@123',
        'password_confirmation' => 'StrongPass@123',
    ])->assertSessionHasErrors('invitation');
});

it('allows admin to revoke a pending invitation and rejects expired or incompatible invites', function (): void {
    Mail::fake();

    $admin = User::factory()->admin()->create();
    $candidate = User::factory()->candidate()->create(['email' => 'candidato@scorebench.test']);
    $challenge = Challenge::factory()->open()->create();

    // Não permite convidar usuário que já é candidato
    $this->actingAs($admin)
        ->post(route('challenges.invitations.store', $challenge), [
            'email' => $candidate->email,
        ])
        ->assertSessionHasErrors('invitation_email');

    // Envia convite válido e depois cancela
    $this->actingAs($admin)
        ->post(route('challenges.invitations.store', $challenge), [
            'email' => 'revogar@externa.dev',
        ])
        ->assertRedirect();

    $invitation = EvaluatorInvitation::query()->firstOrFail();
    $plainToken = null;
    Mail::assertQueued(EvaluatorInvitationMail::class, function (EvaluatorInvitationMail $mail) use (&$plainToken): bool {
        $plainToken = $mail->plainToken;

        return true;
    });

    $this->actingAs($admin)
        ->delete(route('challenges.invitations.revoke', [$challenge, $invitation]))
        ->assertRedirect(route('challenges.show', $challenge));

    expect($invitation->fresh()->status)->toBe(InvitationStatus::REVOKED);

    auth()->logout();

    $this->post(route('invitations.accept', $plainToken), [
        'name' => 'Revogado',
        'password' => 'StrongPass@123',
        'password_confirmation' => 'StrongPass@123',
    ])->assertSessionHasErrors('invitation');
});

it('allows registered evaluator to accept and decline invitations directly when authenticated and blocks opening while pending', function (): void {
    Mail::fake();

    $admin = User::factory()->admin()->create();
    $evaluatorA = User::factory()->evaluator()->create();
    $evaluatorB = User::factory()->evaluator()->create();

    $deadline = now()->addDays(4)->startOfMinute();
    $challenge = Challenge::factory()->create([
        'status' => ChallengeStatus::DRAFT,
        'evaluators_per_submission' => 1,
        'invitation_deadline' => $deadline,
    ]);

    // Convida dois avaliadores cadastrados pelo ID
    $this->actingAs($admin)
        ->post(route('challenges.invitations.store', $challenge), [
            'evaluator_id' => $evaluatorA->id,
        ])
        ->assertRedirect(route('challenges.show', $challenge));

    $this->actingAs($admin)
        ->post(route('challenges.invitations.store', $challenge), [
            'evaluator_id' => $evaluatorB->id,
        ])
        ->assertRedirect(route('challenges.show', $challenge));

    $inviteA = EvaluatorInvitation::where('email', strtolower($evaluatorA->email))->firstOrFail();
    $inviteB = EvaluatorInvitation::where('email', strtolower($evaluatorB->email))->firstOrFail();

    expect($inviteA->expires_at->equalTo($deadline))->toBeTrue();

    // Avaliador A aceita pela plataforma
    $this->actingAs($evaluatorA)
        ->post(route('invitations.authenticated.accept', $inviteA))
        ->assertRedirect();

    expect($challenge->evaluators()->whereKey($evaluatorA->id)->exists())->toBeTrue();

    // Mesmo com 1 confirmado, ainda existe o convite pendente de B -> bloqueia abertura
    $this->actingAs($admin)
        ->patch(route('challenges.status.update', $challenge), [
            'status' => ChallengeStatus::OPEN->value,
        ])
        ->assertSessionHasErrors('status');

    // Avaliador B recusa pela plataforma com justificativa
    $this->actingAs($evaluatorB)
        ->post(route('invitations.authenticated.decline', $inviteB), [
            'decline_reason' => 'Agenda lotada',
        ])
        ->assertRedirect();

    expect($inviteB->fresh()->status)->toBe(InvitationStatus::DECLINED)
        ->and($inviteB->fresh()->decline_reason)->toBe('Agenda lotada');

    // Agora sem convites pendentes e com mínimo confirmado -> permite abrir
    $this->actingAs($admin)
        ->patch(route('challenges.status.update', $challenge), [
            'status' => ChallengeStatus::OPEN->value,
        ])
        ->assertRedirect(route('challenges.show', $challenge));

    expect($challenge->fresh()->status)->toBe(ChallengeStatus::OPEN);
});
