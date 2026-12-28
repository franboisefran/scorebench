<?php

declare(strict_types=1);

use App\Enums\UserRole;
use App\Models\Challenge;
use App\Models\EvaluationAssignment;
use App\Models\Submission;
use App\Models\User;
use App\Models\UserProfile;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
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
            ->has('users.data', 3)->where('users.meta.total', 3)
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

it('allows an admin to delete an evaluator or candidate without submissions or evaluation assignments', function (): void {
    $admin = User::factory()->admin()->create();
    $evaluator = User::factory()->evaluator()->create();
    $candidate = User::factory()->candidate()->create();

    $challenge = Challenge::factory()->open()->create();
    $challenge->evaluators()->attach($evaluator->id);
    $challenge->enrolledCandidates()->attach($candidate->id, ['enrolled_at' => now()]);

    $this->actingAs($admin)
        ->delete(route('users.destroy', $evaluator))
        ->assertRedirect(route('users.index'));

    $this->actingAs($admin)
        ->delete(route('users.destroy', $candidate))
        ->assertRedirect(route('users.index'));

    $this->assertDatabaseMissing('users', ['id' => $evaluator->id]);
    $this->assertDatabaseMissing('users', ['id' => $candidate->id]);
});

it('prevents deleting admins, self, or users with submissions or evaluation assignments', function (): void {
    $admin = User::factory()->admin()->create();
    $otherAdmin = User::factory()->admin()->create();
    $candidateWithSubmission = User::factory()->candidate()->create();
    $evaluatorWithAssignment = User::factory()->evaluator()->create();

    $challenge = Challenge::factory()->evaluating()->create();
    $submission = Submission::factory()->create([
        'challenge_id' => $challenge->id,
        'candidate_id' => $candidateWithSubmission->id,
    ]);
    EvaluationAssignment::factory()->create([
        'submission_id' => $submission->id,
        'evaluator_id' => $evaluatorWithAssignment->id,
    ]);

    $this->actingAs($admin)->delete(route('users.destroy', $admin))->assertSessionHasErrors('delete');
    $this->actingAs($admin)->delete(route('users.destroy', $otherAdmin))->assertSessionHasErrors('delete');
    $this->actingAs($admin)->delete(route('users.destroy', $candidateWithSubmission))->assertSessionHasErrors('delete');
    $this->actingAs($admin)->delete(route('users.destroy', $evaluatorWithAssignment))->assertSessionHasErrors('delete');

    $this->assertDatabaseHas('users', ['id' => $admin->id]);
    $this->assertDatabaseHas('users', ['id' => $otherAdmin->id]);
    $this->assertDatabaseHas('users', ['id' => $candidateWithSubmission->id]);
    $this->assertDatabaseHas('users', ['id' => $evaluatorWithAssignment->id]);
});

it('deletes the profile avatar file from storage when admin deletes a user', function (): void {
    Storage::fake();

    $avatarPath = 'profiles/avatars/admin-deleted-candidate.png';
    Storage::put($avatarPath, 'fake-png-content');

    $admin = User::factory()->admin()->create();
    $candidate = User::factory()->candidate()->create();

    $profile = UserProfile::query()->create([
        'user_id' => $candidate->id,
        'avatar_path' => $avatarPath,
        'avatar_mime' => 'image/png',
    ]);

    $this->actingAs($admin)
        ->delete(route('users.destroy', $candidate))
        ->assertSessionHasNoErrors()
        ->assertRedirect(route('users.index'));

    $this->assertDatabaseMissing('users', ['id' => $candidate->id]);
    $this->assertDatabaseMissing('user_profiles', ['id' => $profile->id]);
    Storage::assertMissing($avatarPath);
});

it('preserves the profile avatar file when admin user deletion is blocked', function (): void {
    Storage::fake();

    $avatarPath = 'profiles/avatars/blocked-candidate.png';
    Storage::put($avatarPath, 'fake-png-content');

    $admin = User::factory()->admin()->create();
    $candidate = User::factory()->candidate()->create();

    UserProfile::query()->create([
        'user_id' => $candidate->id,
        'avatar_path' => $avatarPath,
        'avatar_mime' => 'image/png',
    ]);

    $challenge = Challenge::factory()->evaluating()->create();
    Submission::factory()->create([
        'challenge_id' => $challenge->id,
        'candidate_id' => $candidate->id,
    ]);

    $this->actingAs($admin)
        ->delete(route('users.destroy', $candidate))
        ->assertSessionHasErrors('delete');

    $this->assertDatabaseHas('users', ['id' => $candidate->id]);
    Storage::assertExists($avatarPath);
});

it('exposes avatar_url only for users with a profile avatar on users index', function (): void {
    $admin = User::factory()->admin()->create();
    $withAvatar = User::factory()->candidate()->create();
    $withoutAvatar = User::factory()->evaluator()->create();

    $profile = UserProfile::query()->create([
        'user_id' => $withAvatar->id,
        'avatar_path' => 'profiles/avatars/listed-user.png',
        'avatar_mime' => 'image/png',
    ]);

    $expectedAvatarUrl = route('user-profile.avatar', [
        'user' => $withAvatar->id,
        'v' => $profile->updated_at?->timestamp,
    ], false);

    $this->actingAs($admin)
        ->get(route('users.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page): Assert => $page
            ->component('users/index')
            ->where('users.data', function ($users) use ($withAvatar, $withoutAvatar, $expectedAvatarUrl): bool {
                $byId = collect($users)->keyBy('id');

                return $byId->get($withAvatar->id)['avatar_url'] === $expectedAvatarUrl
                    && $byId->get($withoutAvatar->id)['avatar_url'] === null;
            }));
});
