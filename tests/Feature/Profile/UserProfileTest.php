<?php

declare(strict_types=1);

use App\Actions\Profile\UpdateUserProfileAction;
use App\Enums\ChallengeStatus;
use App\Enums\HomologationStatus;
use App\Enums\UserRole;
use App\Models\Challenge;
use App\Models\EvaluationAssignment;
use App\Models\Submission;
use App\Models\User;
use App\Models\UserProfile;
use Illuminate\Http\Testing\File;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

function fakeProfilePng(string $name, int $width, int $height): File
{
    $chunk = static fn (string $type, string $data): string => pack('N', strlen($data)).$type.$data.pack('N', crc32($type.$data));

    $ihdr = pack('NNCCCCC', $width, $height, 8, 2, 0, 0, 0);
    $scanline = "\x00".str_repeat("\x00\x00\x00", $width);
    $idat = gzcompress(str_repeat($scanline, $height), 9);

    if ($idat === false) {
        throw new RuntimeException('Falha ao comprimir PNG de teste.');
    }

    $png = "\x89PNG\r\n\x1a\n"
        .$chunk('IHDR', $ihdr)
        .$chunk('IDAT', $idat)
        .$chunk('IEND', '');

    return UploadedFile::fake()
        ->createWithContent($name, $png)
        ->mimeType('image/png');
}

test('settings profile page exposes role-specific editing flags', function (): void {
    $candidate = User::factory()->create(['role' => UserRole::CANDIDATE]);
    $evaluator = User::factory()->create(['role' => UserRole::EVALUATOR]);
    $admin = User::factory()->create(['role' => UserRole::ADMIN]);

    $this->actingAs($candidate)
        ->get(route('profile.edit'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('settings/profile')
            ->where('profileDetails.can_edit_specialties', false)
            ->where('profileDetails.can_edit_availability', false)
        );

    $this->actingAs($evaluator)
        ->get(route('profile.edit'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('settings/profile')
            ->where('profileDetails.can_edit_specialties', true)
            ->where('profileDetails.can_edit_availability', true)
        );

    $this->actingAs($admin)
        ->get(route('profile.edit'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('settings/profile')
            ->where('profileDetails.can_edit_specialties', true)
            ->where('profileDetails.can_edit_availability', false)
        );
});

test('candidate cannot persist specialties or review availability while evaluator can', function (): void {
    $candidate = User::factory()->create(['role' => UserRole::CANDIDATE]);
    $evaluator = User::factory()->create(['role' => UserRole::EVALUATOR]);

    $this->actingAs($candidate)
        ->patch(route('profile.details.update'), [
            'headline' => 'Dev PHP & React',
            'bio' => 'Participante de desafios técnicos.',
            'location' => 'Criciúma, SC',
            'github_url' => 'https://github.com/candidato',
            'linkedin_url' => 'https://linkedin.com/in/candidato',
            'portfolio_url' => 'https://candidato.dev',
            'skills' => ['Laravel', 'React'],
            'specialties' => ['Segurança'],
            'is_available_for_review' => false,
        ])
        ->assertRedirect(route('profile.edit'))
        ->assertSessionHas('status', 'profile-details-updated');

    $candidateProfile = $candidate->fresh()->profile;

    expect($candidateProfile)->not->toBeNull()
        ->and($candidateProfile->headline)->toBe('Dev PHP & React')
        ->and($candidateProfile->skills)->toBe(['Laravel', 'React'])
        ->and($candidateProfile->specialties)->toBeNull()
        ->and($candidateProfile->is_available_for_review)->toBeTrue();

    $this->actingAs($evaluator)
        ->patch(route('profile.details.update'), [
            'headline' => 'Staff Engineer',
            'specialties' => ['Arquitetura', 'APIs REST'],
            'is_available_for_review' => false,
        ])
        ->assertRedirect(route('profile.edit'))
        ->assertSessionHas('status', 'profile-details-updated');

    $evaluatorProfile = $evaluator->fresh()->profile;

    expect($evaluatorProfile->specialties)->toBe(['Arquitetura', 'APIs REST'])
        ->and($evaluatorProfile->is_available_for_review)->toBeFalse();
});

test('update action trims optional text and deduplicates tags case-insensitively', function (): void {
    $evaluator = User::factory()->create(['role' => UserRole::EVALUATOR]);

    $profile = app(UpdateUserProfileAction::class)->execute(
        user: $evaluator,
        data: [
            'headline' => '   Tech Lead   ',
            'bio' => '   ',
            'skills' => ['  Laravel  ', 'laravel', 'TypeScript', '', 'TYPESCRIPT'],
            'specialties' => ['Backend', 'backend', '   '],
        ],
    );

    expect($profile->headline)->toBe('Tech Lead')
        ->and($profile->bio)->toBeNull()
        ->and($profile->skills)->toBe(['Laravel', 'TypeScript'])
        ->and($profile->specialties)->toBe(['Backend']);
});

test('profile details validation rejects invalid urls and duplicate skills', function (): void {
    $user = User::factory()->create(['role' => UserRole::CANDIDATE]);

    $this->actingAs($user)
        ->patch(route('profile.details.update'), [
            'github_url' => 'javascript:alert(1)',
            'linkedin_url' => 'linkedin.com/in/sem-esquema',
            'portfolio_url' => 'ftp://exemplo.com',
            'skills' => ['Laravel', 'laravel'],
        ])
        ->assertSessionHasErrors([
            'github_url',
            'linkedin_url',
            'portfolio_url',
            'skills.1',
        ]);
});

test('avatar upload replaces old file and remove_avatar deletes it from private storage', function (): void {
    Storage::fake();

    $user = User::factory()->create(['role' => UserRole::CANDIDATE]);

    $this->actingAs($user)
        ->patch(route('profile.details.update'), [
            'avatar' => fakeProfilePng('first.png', 200, 200),
        ])
        ->assertRedirect(route('profile.edit'));

    $firstPath = $user->fresh()->profile->avatar_path;

    expect($firstPath)->not->toBeNull();
    Storage::assertExists($firstPath);

    $this->actingAs($user)
        ->patch(route('profile.details.update'), [
            'avatar' => fakeProfilePng('second.png', 240, 240),
        ])
        ->assertRedirect(route('profile.edit'));

    $secondPath = $user->fresh()->profile->avatar_path;

    expect($secondPath)->not->toBe($firstPath);
    Storage::assertMissing($firstPath);
    Storage::assertExists($secondPath);

    $this->actingAs($user)
        ->patch(route('profile.details.update'), [
            'remove_avatar' => true,
        ])
        ->assertRedirect(route('profile.edit'));

    $profileAfterRemoval = $user->fresh()->profile;

    expect($profileAfterRemoval->avatar_path)->toBeNull()
        ->and($profileAfterRemoval->avatar_mime)->toBeNull();
    Storage::assertMissing($secondPath);
});

test('avatar upload rejects svg, oversized files, and dimensions below minimum', function (): void {
    Storage::fake();

    $user = User::factory()->create(['role' => UserRole::CANDIDATE]);

    $this->actingAs($user)
        ->patch(route('profile.details.update'), [
            'avatar' => UploadedFile::fake()->create('avatar.svg', 10, 'image/svg+xml'),
        ])
        ->assertSessionHasErrors('avatar');

    $this->actingAs($user)
        ->patch(route('profile.details.update'), [
            'avatar' => fakeProfilePng('small.png', 32, 32),
        ])
        ->assertSessionHasErrors('avatar');

    $this->actingAs($user)
        ->patch(route('profile.details.update'), [
            'avatar' => fakeProfilePng('big.png', 200, 200)->size(2500),
        ])
        ->assertSessionHasErrors('avatar');
});

test('guests can view admin and evaluator profiles without private fields or draft challenges', function (): void {
    $admin = User::factory()->create(['role' => UserRole::ADMIN]);
    $evaluator = User::factory()->create(['role' => UserRole::EVALUATOR]);
    $candidate = User::factory()->create(['role' => UserRole::CANDIDATE]);

    UserProfile::query()->create([
        'user_id' => $evaluator->id,
        'specialties' => ['APIs REST'],
        'is_available_for_review' => true,
    ]);

    $draftChallenge = Challenge::factory()->create([
        'created_by' => $admin->id,
        'status' => 'draft',
    ]);
    $openChallenge = Challenge::factory()->create([
        'created_by' => $admin->id,
        'status' => ChallengeStatus::OPEN,
    ]);

    $draftChallenge->evaluators()->attach($evaluator->id);
    $openChallenge->evaluators()->attach($evaluator->id);

    $openSubmission = Submission::factory()->create([
        'challenge_id' => $openChallenge->id,
        'candidate_id' => $candidate->id,
    ]);

    EvaluationAssignment::factory()->create([
        'challenge_id' => $openChallenge->id,
        'submission_id' => $openSubmission->id,
        'evaluator_id' => $evaluator->id,
        'status' => 'completed',
    ]);

    $this->get(route('user-profile.show', $admin))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('profiles/show')
            ->where('user.email', null)
            ->where('admin_data.stats.created_challenges_count', 1)
        );

    $this->get(route('user-profile.show', $evaluator))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('profiles/show')
            ->where('user.email', null)
            ->where('profile.specialties', ['APIs REST'])
            ->where('evaluator_data.stats.assigned_challenges_count', 1)
            ->where('evaluator_data.stats.completed_evaluations_count', 1)
            ->where('evaluator_data.stats.pending_evaluations_count', null)
        );

    $this->actingAs($evaluator)
        ->get(route('user-profile.me'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('profiles/show')
            ->where('user.email', $evaluator->email)
            ->where('evaluator_data.stats.assigned_challenges_count', 2)
            ->where('evaluator_data.stats.pending_evaluations_count', 0)
            ->where('viewer.is_owner', true)
            ->where('viewer.can_edit', true)
        );
});

test('candidate profile enforces access policy and hides email from evaluators', function (): void {
    $candidate = User::factory()->create(['role' => UserRole::CANDIDATE]);
    $otherCandidate = User::factory()->create(['role' => UserRole::CANDIDATE]);
    $evaluator = User::factory()->create(['role' => UserRole::EVALUATOR]);
    $admin = User::factory()->create(['role' => UserRole::ADMIN]);

    $this->get(route('user-profile.show', $candidate))->assertNotFound();

    $this->actingAs($otherCandidate)
        ->get(route('user-profile.show', $candidate))
        ->assertNotFound();

    $this->actingAs($candidate)
        ->get(route('user-profile.show', $candidate))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('user.email', $candidate->email)
            ->where('viewer.is_owner', true)
            ->where('viewer.can_edit', true)
            ->where('viewer.can_manage_users', false)
        );

    $this->actingAs($evaluator)
        ->get(route('user-profile.show', $candidate))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('user.email', null)
            ->where('viewer.is_owner', false)
            ->where('viewer.can_edit', false)
            ->where('viewer.can_manage_users', false)
        );

    $this->actingAs($admin)
        ->get(route('user-profile.show', $candidate))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('user.email', $candidate->email)
            ->where('viewer.is_owner', false)
            ->where('viewer.can_edit', false)
            ->where('viewer.can_manage_users', true)
        );
});

test('avatar route enforces authorization, cache headers, and mime whitelist', function (): void {
    Storage::fake();

    $evaluator = User::factory()->create(['role' => UserRole::EVALUATOR]);
    $candidate = User::factory()->create(['role' => UserRole::CANDIDATE]);
    $otherCandidate = User::factory()->create(['role' => UserRole::CANDIDATE]);
    $admin = User::factory()->create(['role' => UserRole::ADMIN]);

    $action = app(UpdateUserProfileAction::class);
    $action->execute($evaluator, [], fakeProfilePng('eval.png', 128, 128));
    $action->execute($candidate, [], fakeProfilePng('cand.png', 128, 128));

    $publicResponse = $this->get(route('user-profile.avatar', $evaluator))
        ->assertOk()
        ->assertHeader('X-Content-Type-Options', 'nosniff')
        ->assertHeader('Content-Type', 'image/png');

    expect((string) $publicResponse->headers->get('Cache-Control'))->toContain('public');

    $this->get(route('user-profile.avatar', $candidate))->assertNotFound();

    $this->actingAs($otherCandidate)
        ->get(route('user-profile.avatar', $candidate))
        ->assertNotFound();

    $privateResponse = $this->actingAs($evaluator)
        ->get(route('user-profile.avatar', $candidate))
        ->assertOk()
        ->assertHeader('X-Content-Type-Options', 'nosniff');

    expect((string) $privateResponse->headers->get('Cache-Control'))->toContain('private');

    Storage::put('profiles/avatars/evil.svg', '<svg xmlns="http://www.w3.org/2000/svg"></svg>');
    UserProfile::query()->create([
        'user_id' => $admin->id,
        'avatar_path' => 'profiles/avatars/evil.svg',
        'avatar_mime' => 'image/svg+xml',
    ]);

    $this->get(route('user-profile.avatar', $admin))->assertNotFound();
});

test('active blind review blocks evaluator profile access while preserving full stats for owner and admin', function (): void {
    $admin = User::factory()->create(['role' => UserRole::ADMIN]);
    $evaluator = User::factory()->create(['role' => UserRole::EVALUATOR]);
    $candidate = User::factory()->create(['role' => UserRole::CANDIDATE]);

    $openBlind = Challenge::factory()->create([
        'created_by' => $admin->id,
        'status' => ChallengeStatus::OPEN,
        'blind_review' => true,
    ]);
    $closedBlind = Challenge::factory()->create([
        'created_by' => $admin->id,
        'status' => ChallengeStatus::CLOSED,
        'blind_review' => true,
    ]);
    $openPublic = Challenge::factory()->create([
        'created_by' => $admin->id,
        'status' => ChallengeStatus::OPEN,
        'blind_review' => false,
    ]);

    foreach ([$openBlind, $closedBlind, $openPublic] as $challenge) {
        $candidate->enrolledChallenges()->attach($challenge->id, ['enrolled_at' => now()]);
        Submission::factory()->create([
            'challenge_id' => $challenge->id,
            'candidate_id' => $candidate->id,
            'homologation_status' => HomologationStatus::APPROVED,
        ]);
    }

    $this->actingAs($evaluator)
        ->get(route('user-profile.show', $candidate))
        ->assertNotFound();

    foreach ([$candidate, $admin] as $privilegedViewer) {
        $this->actingAs($privilegedViewer)
            ->get(route('user-profile.show', $candidate))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->missing('viewer.hidden_blind_submissions_count')
                ->where('candidate_data.stats.enrolled_challenges_count', 3)
                ->where('candidate_data.stats.submissions_count', 3)
                ->where('candidate_data.stats.approved_submissions_count', 3)
            );
    }
});

test('soft-deleted challenges are excluded cleanly from profile queries and stats', function (): void {
    $admin = User::factory()->create(['role' => UserRole::ADMIN]);
    $evaluator = User::factory()->create(['role' => UserRole::EVALUATOR]);
    $candidate = User::factory()->create(['role' => UserRole::CANDIDATE]);

    $deletedChallenge = Challenge::factory()->create([
        'created_by' => $admin->id,
        'status' => ChallengeStatus::CLOSED,
        'blind_review' => false,
    ]);

    $deletedChallenge->evaluators()->attach($evaluator->id);
    $candidate->enrolledChallenges()->attach($deletedChallenge->id, ['enrolled_at' => now()]);

    $submission = Submission::factory()->create([
        'challenge_id' => $deletedChallenge->id,
        'candidate_id' => $candidate->id,
        'homologation_status' => HomologationStatus::APPROVED,
    ]);

    EvaluationAssignment::factory()->create([
        'challenge_id' => $deletedChallenge->id,
        'submission_id' => $submission->id,
        'evaluator_id' => $evaluator->id,
        'status' => 'completed',
    ]);

    $deletedChallenge->delete();

    $this->actingAs($admin)
        ->get(route('user-profile.show', $admin))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('admin_data.stats.created_challenges_count', 0)
        );

    $this->actingAs($evaluator)
        ->get(route('user-profile.show', $evaluator))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('evaluator_data.stats.assigned_challenges_count', 0)
            ->where('evaluator_data.stats.completed_evaluations_count', 0)
        );

    $this->actingAs($admin)
        ->get(route('user-profile.show', $candidate))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('candidate_data.stats.enrolled_challenges_count', 0)
            ->where('candidate_data.stats.submissions_count', 0)
            ->where('candidate_data.stats.approved_submissions_count', 0)
        );
});

test('inertia shared auth user exposes avatar_url when profile has an avatar', function (): void {
    $userWithAvatar = User::factory()->create(['role' => UserRole::CANDIDATE]);
    $userWithoutAvatar = User::factory()->create(['role' => UserRole::EVALUATOR]);

    $profile = UserProfile::query()->create([
        'user_id' => $userWithAvatar->id,
        'avatar_path' => 'profiles/avatars/shared-sidebar.png',
        'avatar_mime' => 'image/png',
    ]);

    $expectedAvatarUrl = route('user-profile.avatar', [
        'user' => $userWithAvatar->id,
        'v' => $profile->updated_at?->timestamp,
    ], false);

    $this->actingAs($userWithAvatar)
        ->get(route('profile.edit'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('auth.user.avatar_url', $expectedAvatarUrl)
        );

    $this->actingAs($userWithoutAvatar)
        ->get(route('profile.edit'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('auth.user.avatar_url', null)
        );
});

test('evaluator receives 404 for candidate profile and avatar while candidate has a submission in an active blind challenge', function (): void {
    Storage::fake();

    $avatarPath = 'profiles/avatars/blind-candidate.png';
    Storage::put($avatarPath, 'fake-png-content');

    $admin = User::factory()->create(['role' => UserRole::ADMIN]);
    $evaluator = User::factory()->create(['role' => UserRole::EVALUATOR]);
    $candidate = User::factory()->create(['role' => UserRole::CANDIDATE]);

    UserProfile::query()->create([
        'user_id' => $candidate->id,
        'avatar_path' => $avatarPath,
        'avatar_mime' => 'image/png',
        'github_url' => 'https://github.com/blind-candidate',
    ]);

    $blindChallenge = Challenge::factory()->evaluating()->create([
        'blind_review' => true,
    ]);

    Submission::factory()->create([
        'challenge_id' => $blindChallenge->id,
        'candidate_id' => $candidate->id,
    ]);

    $this->actingAs($evaluator)
        ->get(route('user-profile.show', $candidate))
        ->assertNotFound();

    $this->actingAs($evaluator)
        ->get(route('user-profile.avatar', $candidate))
        ->assertNotFound();

    // Admin e o próprio candidato continuam com acesso normal e sem cache compartilhado
    $this->actingAs($admin)
        ->get(route('user-profile.show', $candidate))
        ->assertOk();

    $avatarResponse = $this->actingAs($admin)
        ->get(route('user-profile.avatar', $candidate))
        ->assertOk();

    expect((string) $avatarResponse->headers->get('Cache-Control'))
        ->toContain('private')
        ->toContain('no-store');

    $this->actingAs($candidate)
        ->get(route('user-profile.show', $candidate))
        ->assertOk();
});

test('evaluator receives 404 for candidate profile and avatar when candidate is enrolled in an active blind challenge even before submitting', function (): void {
    Storage::fake();

    $avatarPath = 'profiles/avatars/enrolled-blind-candidate.png';
    Storage::put($avatarPath, 'fake-png-content');

    $evaluator = User::factory()->create(['role' => UserRole::EVALUATOR]);
    $candidate = User::factory()->create(['role' => UserRole::CANDIDATE]);

    UserProfile::query()->create([
        'user_id' => $candidate->id,
        'avatar_path' => $avatarPath,
        'avatar_mime' => 'image/png',
    ]);

    $blindChallenge = Challenge::factory()->open()->create([
        'blind_review' => true,
    ]);
    $blindChallenge->enrolledCandidates()->attach($candidate->id, ['enrolled_at' => now()]);

    $this->actingAs($evaluator)
        ->get(route('user-profile.show', $candidate))
        ->assertNotFound();

    $this->actingAs($evaluator)
        ->get(route('user-profile.avatar', $candidate))
        ->assertNotFound();
});

test('evaluator can view candidate profile and avatar when blind challenges are closed, soft-deleted, or non-blind', function (): void {
    Storage::fake();

    $avatarPath = 'profiles/avatars/visible-candidate.png';
    Storage::put($avatarPath, 'fake-png-content');

    $evaluator = User::factory()->create(['role' => UserRole::EVALUATOR]);
    $candidate = User::factory()->create(['role' => UserRole::CANDIDATE]);

    UserProfile::query()->create([
        'user_id' => $candidate->id,
        'avatar_path' => $avatarPath,
        'avatar_mime' => 'image/png',
    ]);

    $closedBlindChallenge = Challenge::factory()->closed()->create([
        'blind_review' => true,
    ]);
    $closedBlindChallenge->enrolledCandidates()->attach($candidate->id, ['enrolled_at' => now()]);
    Submission::factory()->create([
        'challenge_id' => $closedBlindChallenge->id,
        'candidate_id' => $candidate->id,
    ]);

    $softDeletedBlindChallenge = Challenge::factory()->evaluating()->create([
        'blind_review' => true,
    ]);
    Submission::factory()->create([
        'challenge_id' => $softDeletedBlindChallenge->id,
        'candidate_id' => $candidate->id,
    ]);
    $softDeletedBlindChallenge->delete();

    $openNonBlindChallenge = Challenge::factory()->open()->create([
        'blind_review' => false,
    ]);
    $openNonBlindChallenge->enrolledCandidates()->attach($candidate->id, ['enrolled_at' => now()]);

    $this->actingAs($evaluator)
        ->get(route('user-profile.show', $candidate))
        ->assertOk();

    $this->actingAs($evaluator)
        ->get(route('user-profile.avatar', $candidate))
        ->assertOk();
});

test('public profile and avatar routes apply rate limiting headers', function (): void {
    Storage::fake();

    $evaluator = User::factory()->create(['role' => UserRole::EVALUATOR]);
    app(UpdateUserProfileAction::class)->execute($evaluator, [], fakeProfilePng('rate.png', 128, 128));

    $this->get(route('user-profile.show', $evaluator))
        ->assertOk()
        ->assertHeader('X-RateLimit-Limit', '60');

    $this->get(route('user-profile.avatar', $evaluator))
        ->assertOk()
        ->assertHeader('X-RateLimit-Limit', '120');
});
