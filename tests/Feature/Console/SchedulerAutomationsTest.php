<?php

declare(strict_types=1);

use App\Enums\AssignmentStatus;
use App\Enums\HomologationAppealStatus;
use App\Enums\HomologationStatus;
use App\Enums\InvitationStatus;
use App\Models\Challenge;
use App\Models\EvaluationAssignment;
use App\Models\EvaluatorInvitation;
use App\Models\Submission;
use App\Models\User;
use App\Notifications\AppealDeadlineReminder;
use App\Notifications\PendingEvaluationsReminder;
use App\Notifications\SubmissionDeadlineReminder;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Notification;

afterEach(function (): void {
    Carbon::setTestNow();
});

it('registers automated invitation expiration and reminder commands in the schedule', function (): void {
    $events = app(Schedule::class)->events();
    $commands = array_map(static fn ($event): string => (string) $event->command, $events);

    expect(collect($commands)->contains(fn (string $cmd): bool => str_contains($cmd, 'scorebench:expire-invitations')))->toBeTrue();
    expect(collect($commands)->contains(fn (string $cmd): bool => str_contains($cmd, 'scorebench:send-reminders')))->toBeTrue();
});

it('expires overdue pending invitations without touching active or already answered ones', function (): void {
    Carbon::setTestNow(Carbon::parse('2026-12-29 12:00:00'));

    $challenge = Challenge::factory()->open()->create();

    $overduePending = EvaluatorInvitation::create([
        'challenge_id' => $challenge->id,
        'invited_by' => $challenge->created_by,
        'email' => 'overdue@scorebench.test',
        'token_hash' => hash('sha256', 'token-1'),
        'status' => InvitationStatus::PENDING,
        'expires_at' => now()->subMinute(),
    ]);

    $activePending = EvaluatorInvitation::create([
        'challenge_id' => $challenge->id,
        'invited_by' => $challenge->created_by,
        'email' => 'active@scorebench.test',
        'token_hash' => hash('sha256', 'token-2'),
        'status' => InvitationStatus::PENDING,
        'expires_at' => now()->addHours(6),
    ]);

    $acceptedOld = EvaluatorInvitation::create([
        'challenge_id' => $challenge->id,
        'invited_by' => $challenge->created_by,
        'email' => 'accepted@scorebench.test',
        'token_hash' => hash('sha256', 'token-3'),
        'status' => InvitationStatus::ACCEPTED,
        'expires_at' => now()->subDays(2),
    ]);

    $this->artisan('scorebench:expire-invitations')
        ->assertSuccessful();

    expect($overduePending->fresh()->status)->toBe(InvitationStatus::EXPIRED);
    expect($overduePending->fresh()->isExpired())->toBeTrue();
    expect($activePending->fresh()->status)->toBe(InvitationStatus::PENDING);
    expect($acceptedOld->fresh()->status)->toBe(InvitationStatus::ACCEPTED);
});

it('sends idempotent submission deadline reminders only to enrolled candidates without a submission', function (): void {
    Notification::fake();
    Carbon::setTestNow(Carbon::parse('2026-12-29 12:00:00'));

    $enrolledPending = User::factory()->candidate()->create();
    $enrolledSubmitted = User::factory()->candidate()->create();
    $farCandidate = User::factory()->candidate()->create();

    $dueSoonChallenge = Challenge::factory()->open()->create([
        'submission_deadline' => now()->addHours(12),
    ]);
    $dueSoonChallenge->enrolledCandidates()->attach([
        $enrolledPending->id => ['enrolled_at' => now()->subDay()],
        $enrolledSubmitted->id => ['enrolled_at' => now()->subDay()],
    ]);

    Submission::factory()->create([
        'challenge_id' => $dueSoonChallenge->id,
        'candidate_id' => $enrolledSubmitted->id,
    ]);

    $farChallenge = Challenge::factory()->open()->create([
        'submission_deadline' => now()->addDays(5),
    ]);
    $farChallenge->enrolledCandidates()->attach([
        $farCandidate->id => ['enrolled_at' => now()->subDay()],
    ]);

    $this->artisan('scorebench:send-reminders')->assertSuccessful();

    Notification::assertSentToTimes($enrolledPending, SubmissionDeadlineReminder::class, 1);
    Notification::assertNotSentTo($enrolledSubmitted, SubmissionDeadlineReminder::class);
    Notification::assertNotSentTo($farCandidate, SubmissionDeadlineReminder::class);

    // Segunda execução na mesma janela não deve duplicar
    $this->artisan('scorebench:send-reminders')->assertSuccessful();
    Notification::assertSentToTimes($enrolledPending, SubmissionDeadlineReminder::class, 1);

    // Se o prazo for prorrogado e entrar novamente na janela, dispara um novo lembrete
    $dueSoonChallenge->update(['submission_deadline' => now()->addHours(20)]);
    $this->artisan('scorebench:send-reminders')->assertSuccessful();
    Notification::assertSentToTimes($enrolledPending, SubmissionDeadlineReminder::class, 2);
});

it('sends idempotent appeal deadline reminders only for eligible rejected submissions without appeal', function (): void {
    Notification::fake();
    Carbon::setTestNow(Carbon::parse('2026-12-29 12:00:00'));

    $challenge = Challenge::factory()->open()->create();
    $eligibleCandidate = User::factory()->candidate()->create();
    $alreadyAppealedCandidate = User::factory()->candidate()->create();
    $definitiveCandidate = User::factory()->candidate()->create();

    Submission::factory()->create([
        'challenge_id' => $challenge->id,
        'candidate_id' => $eligibleCandidate->id,
        'homologation_status' => HomologationStatus::REJECTED,
        'homologation_appeal_allowed' => true,
        'homologation_appeal_status' => HomologationAppealStatus::NONE,
        'homologation_appeal_deadline' => now()->addHours(6),
    ]);

    Submission::factory()->create([
        'challenge_id' => $challenge->id,
        'candidate_id' => $alreadyAppealedCandidate->id,
        'homologation_status' => HomologationStatus::REJECTED,
        'homologation_appeal_allowed' => true,
        'homologation_appeal_status' => HomologationAppealStatus::PENDING,
        'homologation_appeal_deadline' => now()->addHours(6),
    ]);

    Submission::factory()->create([
        'challenge_id' => $challenge->id,
        'candidate_id' => $definitiveCandidate->id,
        'homologation_status' => HomologationStatus::REJECTED,
        'homologation_appeal_allowed' => false,
        'homologation_appeal_status' => HomologationAppealStatus::NONE,
        'homologation_appeal_deadline' => null,
    ]);

    $this->artisan('scorebench:send-reminders')->assertSuccessful();

    Notification::assertSentToTimes($eligibleCandidate, AppealDeadlineReminder::class, 1);
    Notification::assertNotSentTo($alreadyAppealedCandidate, AppealDeadlineReminder::class);
    Notification::assertNotSentTo($definitiveCandidate, AppealDeadlineReminder::class);

    // Idempotência
    $this->artisan('scorebench:send-reminders')->assertSuccessful();
    Notification::assertSentToTimes($eligibleCandidate, AppealDeadlineReminder::class, 1);
});

it('sends blind-safe pending evaluation reminders respecting age threshold and repeat cooldown', function (): void {
    Notification::fake();
    Carbon::setTestNow(Carbon::parse('2026-12-29 12:00:00'));

    $evaluatorStale = User::factory()->evaluator()->create();
    $evaluatorFresh = User::factory()->evaluator()->create();
    $candidateA = User::factory()->candidate()->create(['name' => 'Candidato Oculto Um']);
    $candidateB = User::factory()->candidate()->create(['name' => 'Candidato Oculto Dois']);

    $challenge = Challenge::factory()->evaluating()->create([
        'blind_review' => true,
    ]);

    $submissionA = Submission::factory()->create([
        'challenge_id' => $challenge->id,
        'candidate_id' => $candidateA->id,
        'homologation_status' => HomologationStatus::APPROVED,
    ]);
    $submissionB = Submission::factory()->create([
        'challenge_id' => $challenge->id,
        'candidate_id' => $candidateB->id,
        'homologation_status' => HomologationStatus::APPROVED,
    ]);

    $staleAssignment = EvaluationAssignment::create([
        'challenge_id' => $challenge->id,
        'submission_id' => $submissionA->id,
        'evaluator_id' => $evaluatorStale->id,
        'status' => AssignmentStatus::PENDING,
    ]);
    $staleAssignment->forceFill(['created_at' => now()->subHours(50)])->saveQuietly();

    EvaluationAssignment::create([
        'challenge_id' => $challenge->id,
        'submission_id' => $submissionB->id,
        'evaluator_id' => $evaluatorStale->id,
        'status' => AssignmentStatus::PENDING,
    ]);

    EvaluationAssignment::create([
        'challenge_id' => $challenge->id,
        'submission_id' => $submissionA->id,
        'evaluator_id' => $evaluatorFresh->id,
        'status' => AssignmentStatus::PENDING,
    ]);

    $this->artisan('scorebench:send-reminders')->assertSuccessful();

    Notification::assertSentToTimes($evaluatorStale, PendingEvaluationsReminder::class, 1);
    Notification::assertNotSentTo($evaluatorFresh, PendingEvaluationsReminder::class);

    Notification::assertSentTo(
        $evaluatorStale,
        PendingEvaluationsReminder::class,
        function (PendingEvaluationsReminder $notification) use ($evaluatorStale): bool {
            $mail = $notification->toMail($evaluatorStale);
            $rendered = view($mail->view, $mail->viewData)->render();

            return $notification->pendingCount === 2
                 && ! str_contains($rendered, 'Candidato Oculto');
        },
    );

    // Dentro do cooldown (24h depois): não repete
    Carbon::setTestNow(Carbon::parse('2026-12-30 12:00:00'));
    $this->artisan('scorebench:send-reminders')->assertSuccessful();
    Notification::assertSentToTimes($evaluatorStale, PendingEvaluationsReminder::class, 1);

    // Após o cooldown de 48h: envia novo lembrete
    Carbon::setTestNow(Carbon::parse('2026-12-31 12:01:00'));
    $this->artisan('scorebench:send-reminders')->assertSuccessful();
    Notification::assertSentToTimes($evaluatorStale, PendingEvaluationsReminder::class, 2);
});
