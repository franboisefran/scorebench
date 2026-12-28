<?php

declare(strict_types=1);

use App\Enums\UserRole;
use App\Models\User;
use App\Models\UserProfile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;

test('guest cannot delete account', function (): void {
    $this->delete(route('profile.destroy'), [
        'password' => 'password',
    ])->assertRedirect(route('login'));
});

test('password is required to delete account', function (): void {
    $user = User::factory()->create([
        'role' => UserRole::EVALUATOR,
        'password' => Hash::make('password'),
    ]);

    $this->actingAs($user)
        ->from(route('profile.edit'))
        ->delete(route('profile.destroy'), [
            'password' => '',
        ])
        ->assertSessionHasErrors('password')
        ->assertRedirect(route('profile.edit'));

    $this->assertAuthenticatedAs($user);
    expect($user->fresh())->not->toBeNull();
});

test('deleting own account invalidates session token', function (): void {
    $user = User::factory()->create([
        'role' => UserRole::CANDIDATE,
        'password' => Hash::make('password'),
    ]);

    $this->actingAs($user)
        ->get(route('profile.edit'))
        ->assertOk();

    $previousToken = session()->token();

    $this->actingAs($user)
        ->delete(route('profile.destroy'), [
            'password' => 'password',
        ])
        ->assertSessionHasNoErrors()
        ->assertRedirect('/');

    $this->assertGuest();
    expect($user->fresh())->toBeNull()
        ->and(session()->token())->not->toBe($previousToken);
});

test('sole admin cannot delete their own account', function (): void {
    $admin = User::factory()->create([
        'role' => UserRole::ADMIN,
        'password' => Hash::make('password'),
    ]);

    $this->actingAs($admin)
        ->from(route('profile.edit'))
        ->delete(route('profile.destroy'), [
            'password' => 'password',
        ])
        ->assertSessionHasErrors([
            'password' => 'Não é possível excluir a conta do único administrador do sistema',
        ])
        ->assertRedirect(route('profile.edit'));

    $this->assertAuthenticatedAs($admin);
    expect($admin->fresh())->not->toBeNull();
});

test('admin can delete their own account when another admin exists', function (): void {
    $adminToDelete = User::factory()->create([
        'role' => UserRole::ADMIN,
        'password' => Hash::make('password'),
    ]);
    $remainingAdmin = User::factory()->create([
        'role' => UserRole::ADMIN,
    ]);

    $this->actingAs($adminToDelete)
        ->from(route('profile.edit'))
        ->delete(route('profile.destroy'), [
            'password' => 'password',
        ])
        ->assertSessionHasNoErrors()
        ->assertRedirect('/');

    $this->assertGuest();
    expect($adminToDelete->fresh())->toBeNull()
        ->and($remainingAdmin->fresh())->not->toBeNull();
});

test('candidate can delete their own account even when only one admin exists', function (): void {
    $admin = User::factory()->create([
        'role' => UserRole::ADMIN,
    ]);
    $candidate = User::factory()->create([
        'role' => UserRole::CANDIDATE,
        'password' => Hash::make('password'),
    ]);

    $this->actingAs($candidate)
        ->from(route('profile.edit'))
        ->delete(route('profile.destroy'), [
            'password' => 'password',
        ])
        ->assertSessionHasNoErrors()
        ->assertRedirect('/');

    $this->assertGuest();
    expect($candidate->fresh())->toBeNull()
        ->and($admin->fresh())->not->toBeNull();
});

test('deleting account cascades removal of user_profiles record', function (): void {
    $user = User::factory()->create([
        'role' => UserRole::EVALUATOR,
        'password' => Hash::make('password'),
    ]);

    $profile = UserProfile::query()->create([
        'user_id' => $user->id,
        'headline' => 'Avaliador técnico',
        'skills' => ['Laravel', 'React'],
    ]);

    $this->actingAs($user)
        ->delete(route('profile.destroy'), [
            'password' => 'password',
        ])
        ->assertSessionHasNoErrors()
        ->assertRedirect('/');

    $this->assertDatabaseMissing('users', ['id' => $user->id]);
    $this->assertDatabaseMissing('user_profiles', ['id' => $profile->id]);
});

test('deleting account removes avatar file from storage', function (): void {
    Storage::fake();

    $avatarPath = 'profiles/avatars/deleted-user.png';
    Storage::put($avatarPath, 'fake-png-content');

    $user = User::factory()->create([
        'role' => UserRole::CANDIDATE,
        'password' => Hash::make('password'),
    ]);

    UserProfile::query()->create([
        'user_id' => $user->id,
        'avatar_path' => $avatarPath,
        'avatar_mime' => 'image/png',
    ]);

    $this->actingAs($user)
        ->delete(route('profile.destroy'), [
            'password' => 'password',
        ])
        ->assertSessionHasNoErrors()
        ->assertRedirect('/');

    $this->assertDatabaseMissing('users', ['id' => $user->id]);
    Storage::assertMissing($avatarPath);
});

test('blocked sole admin deletion preserves avatar file in storage', function (): void {
    Storage::fake();

    $avatarPath = 'profiles/avatars/sole-admin.png';
    Storage::put($avatarPath, 'fake-png-content');

    $admin = User::factory()->create([
        'role' => UserRole::ADMIN,
        'password' => Hash::make('password'),
    ]);

    UserProfile::query()->create([
        'user_id' => $admin->id,
        'avatar_path' => $avatarPath,
        'avatar_mime' => 'image/png',
    ]);

    $this->actingAs($admin)
        ->from(route('profile.edit'))
        ->delete(route('profile.destroy'), [
            'password' => 'password',
        ])
        ->assertSessionHasErrors('password')
        ->assertRedirect(route('profile.edit'));

    expect($admin->fresh())->not->toBeNull();
    Storage::assertExists($avatarPath);
});
