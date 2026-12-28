<?php

declare(strict_types=1);

use App\Enums\UserRole;
use App\Models\User;
use Database\Seeders\AdminUserSeeder;
use Database\Seeders\DemoSeeder;
use Illuminate\Support\Facades\Hash;

it('creates or updates the bootstrap admin user idempotently from config', function (): void {
    config()->set('scorebench.admin.name', 'Admin ScoreBench');
    config()->set('scorebench.admin.email', 'admin@example.com');
    config()->set('scorebench.admin.password', 'secret-pass-123');

    $this->seed(AdminUserSeeder::class);
    $this->seed(AdminUserSeeder::class);

    expect(User::where('email', 'admin@example.com')->count())->toBe(1);

    $admin = User::where('email', 'admin@example.com')->firstOrFail();

    expect($admin->name)->toBe('Admin ScoreBench')
        ->and($admin->role)->toBe(UserRole::ADMIN)
        ->and($admin->email_verified_at)->not->toBeNull()
        ->and(Hash::check('secret-pass-123', $admin->password))->toBeTrue();
});

it('skips admin creation when credentials are not configured', function (): void {
    config()->set('scorebench.admin.email', null);
    config()->set('scorebench.admin.password', null);

    $this->seed(AdminUserSeeder::class);

    expect(User::count())->toBe(0);
});

it('assigns admin role even when AdminUserSeeder::run is called directly without unguard', function (): void {
    config([
        'scorebench.admin.name' => 'Admin Direto',
        'scorebench.admin.email' => 'direct-admin@scorebench.test',
        'scorebench.admin.password' => 'StrongPass1!',
    ]);

    (new AdminUserSeeder)->run();

    $admin = User::query()->where('email', 'direct-admin@scorebench.test')->first();

    expect($admin)->not->toBeNull()
        ->and($admin->isAdmin())->toBeTrue()
        ->and($admin->email_verified_at)->not->toBeNull();
});

it('seeds demo users with expected roles when DemoSeeder::run is called directly', function (): void {
    app()->call([new DemoSeeder, 'run']);

    $admin = User::query()->where('email', 'admin@scorebench.test')->first();
    $evaluator = User::query()->where('email', 'avaliador1@scorebench.test')->first();
    $candidate = User::query()->where('email', 'candidato1@scorebench.test')->first();

    expect($admin?->isAdmin())->toBeTrue()
        ->and($evaluator?->isEvaluator())->toBeTrue()
        ->and($candidate?->isCandidate())->toBeTrue();
});
