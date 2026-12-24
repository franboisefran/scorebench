<?php

declare(strict_types=1);

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Inertia\Testing\AssertableInertia as Assert;

uses(RefreshDatabase::class);

it('lists users for admin and forbids non-admin users', function (): void {
    $admin = User::factory()->create(['role' => UserRole::ADMIN]);
    $evaluator = User::factory()->create(['role' => UserRole::EVALUATOR]);
    $candidate = User::factory()->create(['role' => UserRole::CANDIDATE]);

    $this->actingAs($admin)
        ->get(route('users.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page): Assert => $page
            ->component('users/index')
            ->has('users', 3)
            ->has('roleOptions', 3));

    $this->actingAs($evaluator)
        ->get(route('users.index'))
        ->assertForbidden();

    $this->actingAs($candidate)
        ->get(route('users.index'))
        ->assertForbidden();
});

it('allows admin to create a verified user with a strong password', function (): void {
    $admin = User::factory()->create(['role' => UserRole::ADMIN]);

    $this->actingAs($admin)
        ->post(route('users.store'), [
            'name' => 'Avaliador Banca',
            'email' => 'avaliador@scorebench.test',
            'role' => UserRole::EVALUATOR->value,
            'password' => 'ScoreBench1!',
            'password_confirmation' => 'ScoreBench1!',
        ])
        ->assertSessionHasNoErrors()
        ->assertRedirect(route('users.index'));

    $created = User::query()->where('email', 'avaliador@scorebench.test')->first();

    expect($created)->not->toBeNull()
        ->and($created->role)->toBe(UserRole::EVALUATOR)
        ->and($created->email_verified_at)->not->toBeNull()
        ->and(Hash::check('ScoreBench1!', $created->password))->toBeTrue();
});

it('rejects weak passwords when creating a user', function (): void {
    $admin = User::factory()->create(['role' => UserRole::ADMIN]);

    $this->actingAs($admin)
        ->post(route('users.store'), [
            'name' => 'Conta Fraca',
            'email' => 'fraca@scorebench.test',
            'role' => UserRole::CANDIDATE->value,
            'password' => 'password',
            'password_confirmation' => 'password',
        ])
        ->assertSessionHasErrors('password');

    expect(User::query()->where('email', 'fraca@scorebench.test')->exists())->toBeFalse();
});

it('allows admin to update another user role and blocks self-demotion', function (): void {
    $admin = User::factory()->create(['role' => UserRole::ADMIN]);
    $candidate = User::factory()->create(['role' => UserRole::CANDIDATE]);

    $this->actingAs($admin)
        ->patch(route('users.role.update', $candidate), [
            'role' => UserRole::EVALUATOR->value,
        ])
        ->assertSessionHasNoErrors()
        ->assertRedirect();

    expect($candidate->refresh()->role)->toBe(UserRole::EVALUATOR);

    $this->actingAs($admin)
        ->patch(route('users.role.update', $admin), [
            'role' => UserRole::CANDIDATE->value,
        ])
        ->assertSessionHasErrors('role');

    expect($admin->refresh()->role)->toBe(UserRole::ADMIN);
});

it('forbids non-admin users from creating users or updating roles', function (): void {
    $evaluator = User::factory()->create(['role' => UserRole::EVALUATOR]);
    $candidate = User::factory()->create(['role' => UserRole::CANDIDATE]);

    $this->actingAs($evaluator)
        ->post(route('users.store'), [
            'name' => 'Sem Permissão',
            'email' => 'negado@scorebench.test',
            'role' => UserRole::CANDIDATE->value,
            'password' => 'ScoreBench1!',
            'password_confirmation' => 'ScoreBench1!',
        ])
        ->assertForbidden();

    $this->actingAs($candidate)
        ->patch(route('users.role.update', $evaluator), [
            'role' => UserRole::ADMIN->value,
        ])
        ->assertForbidden();
});
