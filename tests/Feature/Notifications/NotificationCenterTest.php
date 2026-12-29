<?php

declare(strict_types=1);

use App\Models\User;
use Illuminate\Notifications\DatabaseNotification;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;

function createUserNotification(User $user, array $data, ?string $readAt = null): DatabaseNotification
{
    return DatabaseNotification::create([
        'id' => (string) Str::uuid(),
        'type' => 'App\\Notifications\\SubmissionHomologationUpdated',
        'notifiable_type' => User::class,
        'notifiable_id' => $user->id,
        'data' => $data,
        'read_at' => $readAt,
    ]);
}

it('lists notifications with search, status, category filters and pagination', function (): void {
    $user = User::factory()->candidate()->create();

    createUserNotification($user, [
        'type' => 'homologation_approved',
        'title' => 'Submissão homologada — Desafio Alpha',
        'message' => 'Sua entrega foi aprovada pela coordenação',
        'url' => '/challenges/alpha',
    ]);

    createUserNotification($user, [
        'type' => 'challenge_closed',
        'title' => 'Desafio encerrado — Desafio Beta',
        'message' => 'Ranking oficial publicado',
        'url' => '/challenges/beta',
    ], readAt: now()->toDateTimeString());

    for ($i = 1; $i <= 16; $i++) {
        createUserNotification($user, [
            'type' => 'evaluation_allocated',
            'title' => "Avaliação alocada #{$i}",
            'message' => 'Nova submissão na fila',
            'url' => '/evaluations',
        ]);
    }

    $this->actingAs($user)
        ->get('/notifications')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('notifications/index')
            ->where('counts.all', 18)
            ->where('counts.unread', 17)
            ->where('counts.read', 1)
            ->where('notificationsList.meta.per_page', 15)
            ->where('notificationsList.meta.last_page', 2)
            ->has('notificationsList.data', 15));

    $this->actingAs($user)
        ->get('/notifications?status=read&category=challenge_results&q=Beta')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('counts.all', 18)
            ->has('notificationsList.data', 1)
            ->where('notificationsList.data.0.type', 'challenge_closed'));
});

it('allows deleting own notifications and clearing read notifications without affecting others', function (): void {
    $owner = User::factory()->candidate()->create();
    $otherUser = User::factory()->candidate()->create();

    $unread = createUserNotification($owner, [
        'type' => 'homologation_approved',
        'title' => 'Não lida',
        'message' => 'Permanece após limpar lidas',
    ]);

    $read = createUserNotification($owner, [
        'type' => 'challenge_closed',
        'title' => 'Lida',
        'message' => 'Deve ser removida',
    ], readAt: now()->toDateTimeString());

    $otherNotification = createUserNotification($otherUser, [
        'type' => 'challenge_closed',
        'title' => 'De outro usuário',
        'message' => 'Não pode ser excluída',
    ]);

    $this->actingAs($owner)
        ->delete("/notifications/{$otherNotification->id}")
        ->assertNotFound();

    $this->actingAs($owner)
        ->delete('/notifications/read')
        ->assertRedirect();

    expect(DatabaseNotification::whereKey($read->id)->exists())->toBeFalse();
    expect(DatabaseNotification::whereKey($unread->id)->exists())->toBeTrue();

    $this->actingAs($owner)
        ->delete("/notifications/{$unread->id}")
        ->assertRedirect();

    expect(DatabaseNotification::whereKey($unread->id)->exists())->toBeFalse();
    expect(DatabaseNotification::whereKey($otherNotification->id)->exists())->toBeTrue();
});
