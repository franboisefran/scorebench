<?php

declare(strict_types=1);

use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;

function insertFailedJob(string $queue = 'default', string $displayName = 'App\\Notifications\\ChallengeClosed', string $exception = 'RuntimeException: SMTP timeout'): string
{
    $uuid = (string) Str::uuid();
    $payload = json_encode([
        'uuid' => $uuid,
        'displayName' => $displayName,
        'job' => 'Illuminate\\Queue\\CallQueuedHandler@call',
        'maxTries' => 3,
        'data' => [
            'commandName' => $displayName,
            'command' => serialize(new stdClass),
        ],
    ], JSON_THROW_ON_ERROR);

    DB::table('failed_jobs')->insert([
        'uuid' => $uuid,
        'connection' => 'database',
        'queue' => $queue,
        'payload' => $payload,
        'exception' => $exception,
        'failed_at' => now(),
    ]);

    return $uuid;
}

it('restricts queue health monitor and actions to admins', function (): void {
    $candidate = User::factory()->candidate()->create();
    $evaluator = User::factory()->evaluator()->create();
    $uuid = insertFailedJob();

    foreach ([$candidate, $evaluator] as $user) {
        $this->actingAs($user)->get('/queues')->assertForbidden();
        $this->actingAs($user)->post("/queues/failed/{$uuid}/retry")->assertForbidden();
        $this->actingAs($user)->post('/queues/failed/retry-all')->assertForbidden();
        $this->actingAs($user)->delete("/queues/failed/{$uuid}")->assertForbidden();
        $this->actingAs($user)->delete('/queues/failed/flush')->assertForbidden();
    }
});

it('displays queue metrics, pending jobs, and filters failed jobs for admins', function (): void {
    $admin = User::factory()->admin()->create();

    DB::table('jobs')->insert([
        'queue' => 'default',
        'payload' => json_encode(['displayName' => 'App\\Mail\\EvaluatorInvitationMail'], JSON_THROW_ON_ERROR),
        'attempts' => 0,
        'reserved_at' => null,
        'available_at' => now()->timestamp,
        'created_at' => now()->timestamp,
    ]);

    insertFailedJob('default', 'App\\Notifications\\ChallengeClosed', 'SMTP connection refused');
    insertFailedJob('emails', 'App\\Mail\\EvaluatorInvitationMail', 'Mailbox unavailable');

    $this->actingAs($admin)
        ->get('/queues')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('queues/index')
            ->where('metrics.pending', 1)
            ->where('metrics.reserved', 0)
            ->where('metrics.failed', 2)
            ->has('pendingJobs', 1)
            ->has('failedJobs.data', 2));

    $this->actingAs($admin)
        ->get('/queues?queue=emails&q=Mailbox')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('failedJobs.data', 1)
            ->where('failedJobs.data.0.queue', 'emails'));
});

it('allows admin to retry, forget, retry all, and flush failed jobs', function (): void {
    $admin = User::factory()->admin()->create();
    $uuidA = insertFailedJob();
    $uuidB = insertFailedJob();

    $this->actingAs($admin)
        ->post("/queues/failed/{$uuidA}/retry")
        ->assertRedirect();

    expect(DB::table('failed_jobs')->where('uuid', $uuidA)->exists())->toBeFalse();
    expect(DB::table('jobs')->count())->toBe(1);

    $this->actingAs($admin)
        ->delete("/queues/failed/{$uuidB}")
        ->assertRedirect();

    expect(DB::table('failed_jobs')->count())->toBe(0);

    insertFailedJob();
    insertFailedJob();

    $this->actingAs($admin)
        ->post('/queues/failed/retry-all')
        ->assertRedirect();

    expect(DB::table('failed_jobs')->count())->toBe(0);
    expect(DB::table('jobs')->count())->toBe(3);

    insertFailedJob();

    $this->actingAs($admin)
        ->delete('/queues/failed/flush')
        ->assertRedirect();

    expect(DB::table('failed_jobs')->count())->toBe(0);
});
