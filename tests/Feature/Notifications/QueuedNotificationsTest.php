<?php

declare(strict_types=1);

use App\Actions\Challenges\TransitionChallengeStatusAction;
use App\Actions\Evaluation\AllocateChallengeEvaluatorsAction;
use App\Actions\Evaluation\HomologateSubmissionAction;
use App\Actions\Evaluation\ManageSubmissionAllocationAction;
use App\Actions\Evaluation\ResolveHomologationAppealAction;
use App\Enums\ChallengeStatus;
use App\Enums\HomologationAppealStatus;
use App\Enums\HomologationRejectionMode;
use App\Enums\HomologationStatus;
use App\Mail\EvaluatorInvitationMail;
use App\Models\Challenge;
use App\Models\ChallengeAmendment;
use App\Models\EvaluatorInvitation;
use App\Models\Submission;
use App\Models\User;
use App\Notifications\ChallengeAmendmentPublished;
use App\Notifications\ChallengeClosed;
use App\Notifications\EvaluationsAllocated;
use App\Notifications\HomologationAppealResolved;
use App\Notifications\SubmissionHomologationUpdated;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Mail\SendQueuedMailable;
use Illuminate\Notifications\SendQueuedNotifications;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Queue;

it('marks all domain mailables and notifications as queued with afterCommit', function (): void {
    $challenge = Challenge::factory()->open()->create();
    $candidate = User::factory()->candidate()->create();
    $submission = Submission::factory()->create([
        'challenge_id' => $challenge->id,
        'candidate_id' => $candidate->id,
    ]);
    $amendment = ChallengeAmendment::create([
        'challenge_id' => $challenge->id,
        'author_id' => $challenge->created_by,
        'number' => 1,
        'reason' => 'Ajuste de prazo',
        'changes' => [['field' => 'submission_deadline', 'label' => 'Prazo', 'from' => null, 'to' => 'Amanhã']],
    ]);
    $invitation = EvaluatorInvitation::create([
        'challenge_id' => $challenge->id,
        'invited_by' => $challenge->created_by,
        'email' => 'banca@scorebench.test',
        'token_hash' => hash('sha256', 'plain-token'),
        'expires_at' => now()->addDays(3),
    ]);

    $items = [
        new EvaluatorInvitationMail($invitation, 'plain-token'),
        new ChallengeAmendmentPublished($challenge, $amendment),
        new SubmissionHomologationUpdated($submission),
        new HomologationAppealResolved($submission),
        new EvaluationsAllocated($challenge, 2),
        new ChallengeClosed($challenge),
    ];

    foreach ($items as $item) {
        expect($item)->toBeInstanceOf(ShouldQueue::class);
        expect($item->afterCommit)->toBeTrue();
    }
});

it('queues homologation notifications for individual decisions and batch approvals', function (): void {
    Notification::fake();

    $admin = User::factory()->admin()->create();
    $challenge = Challenge::factory()->open()->create();
    $candidateA = User::factory()->candidate()->create();
    $candidateB = User::factory()->candidate()->create();

    $submissionA = Submission::factory()->create([
        'challenge_id' => $challenge->id,
        'candidate_id' => $candidateA->id,
        'homologation_status' => HomologationStatus::PENDING,
    ]);
    $submissionB = Submission::factory()->create([
        'challenge_id' => $challenge->id,
        'candidate_id' => $candidateB->id,
        'homologation_status' => HomologationStatus::PENDING,
    ]);

    $action = app(HomologateSubmissionAction::class);

    $action->execute(
        admin: $admin,
        submission: $submissionA,
        status: HomologationStatus::REJECTED,
        notes: 'Arquivo sem README',
        rejectionMode: HomologationRejectionMode::WITH_RESUBMISSION,
    );

    Notification::assertSentTo(
        $candidateA,
        SubmissionHomologationUpdated::class,
        function (SubmissionHomologationUpdated $notification) use ($candidateA): bool {
            $payload = $notification->toArray($candidateA);
            $mail = $notification->toMail($candidateA);

            return $payload['type'] === 'homologation_rejected'
                && str_contains($mail->subject ?? '', 'Submissão indeferida');
        },
    );

    $approvedCount = $action->approveAllPending($admin, $challenge);
    expect($approvedCount)->toBe(1);

    Notification::assertSentTo(
        $candidateB,
        SubmissionHomologationUpdated::class,
        fn (SubmissionHomologationUpdated $notification): bool => $notification->toArray($candidateB)['type'] === 'homologation_approved',
    );
});

it('queues appeal resolution notification when admin resolves an appeal', function (): void {
    Notification::fake();

    $admin = User::factory()->admin()->create();
    $candidate = User::factory()->candidate()->create();
    $challenge = Challenge::factory()->open()->create();

    $submission = Submission::factory()->create([
        'challenge_id' => $challenge->id,
        'candidate_id' => $candidate->id,
        'homologation_status' => HomologationStatus::REJECTED,
        'homologation_appeal_allowed' => true,
        'homologation_appeal_status' => HomologationAppealStatus::PENDING,
        'homologation_appeal_reason' => 'Enviei o link correto',
        'homologation_appealed_at' => now(),
    ]);

    app(ResolveHomologationAppealAction::class)->execute(
        admin: $admin,
        submission: $submission,
        grant: true,
        notes: 'Recurso aceito pela banca',
    );

    Notification::assertSentTo(
        $candidate,
        HomologationAppealResolved::class,
        fn (HomologationAppealResolved $notification): bool => $notification->toArray($candidate)['type'] === 'appeal_granted',
    );
});

it('queues one grouped blind-safe allocation notification per evaluator and notifies on manual assignment', function (): void {
    Notification::fake();

    $evaluatorA = User::factory()->evaluator()->create();
    $evaluatorB = User::factory()->evaluator()->create();
    $candidateA = User::factory()->candidate()->create(['name' => 'Identidade Secreta Um']);
    $candidateB = User::factory()->candidate()->create(['name' => 'Identidade Secreta Dois']);

    $challenge = Challenge::factory()->open()->create([
        'blind_review' => true,
        'evaluators_per_submission' => 1,
    ]);
    $challenge->evaluators()->attach([$evaluatorA->id, $evaluatorB->id]);

    $submissionA = Submission::factory()->create([
        'challenge_id' => $challenge->id,
        'candidate_id' => $candidateA->id,
        'homologation_status' => HomologationStatus::APPROVED,
    ]);
    Submission::factory()->create([
        'challenge_id' => $challenge->id,
        'candidate_id' => $candidateB->id,
        'homologation_status' => HomologationStatus::APPROVED,
    ]);

    app(AllocateChallengeEvaluatorsAction::class)->execute($challenge);

    Notification::assertSentToTimes($evaluatorA, EvaluationsAllocated::class, 1);
    Notification::assertSentToTimes($evaluatorB, EvaluationsAllocated::class, 1);

    Notification::assertSentTo(
        $evaluatorA,
        EvaluationsAllocated::class,
        function (EvaluationsAllocated $notification) use ($evaluatorA): bool {
            $payload = $notification->toArray($evaluatorA);
            $rendered = view($notification->toMail($evaluatorA)->view, $notification->toMail($evaluatorA)->viewData)->render();

            return $payload['type'] === 'evaluation_allocated'
                && $notification->assignedCount === 1
                && ! str_contains($rendered, 'Identidade Secreta');
        },
    );

    // Alocação manual do outro avaliador na submissionA
    $assignedToA = $submissionA->assignments()->firstOrFail();
    $otherEvaluator = $assignedToA->evaluator_id === $evaluatorA->id ? $evaluatorB : $evaluatorA;

    app(ManageSubmissionAllocationAction::class)->assign($challenge->fresh(), $submissionA, $otherEvaluator);

    Notification::assertSentToTimes($otherEvaluator, EvaluationsAllocated::class, 2);
});

it('queues challenge closed notification once per unique evaluator and participant', function (): void {
    Notification::fake();

    $admin = User::factory()->admin()->create();
    $evaluator = User::factory()->evaluator()->create();
    $enrolledAndSubmitted = User::factory()->candidate()->create();
    $enrolledOnly = User::factory()->candidate()->create();
    $unrelatedUser = User::factory()->candidate()->create();

    $challenge = Challenge::factory()->evaluating()->create([
        'created_by' => $admin->id,
    ]);
    $challenge->evaluators()->attach($evaluator->id);
    $challenge->enrolledCandidates()->attach([
        $enrolledAndSubmitted->id => ['enrolled_at' => now()],
        $enrolledOnly->id => ['enrolled_at' => now()],
    ]);

    Submission::factory()->create([
        'challenge_id' => $challenge->id,
        'candidate_id' => $enrolledAndSubmitted->id,
    ]);

    app(TransitionChallengeStatusAction::class)->execute($challenge, ChallengeStatus::CLOSED, 'Encerramento regular');

    Notification::assertSentToTimes($evaluator, ChallengeClosed::class, 1);
    Notification::assertSentToTimes($enrolledAndSubmitted, ChallengeClosed::class, 1);
    Notification::assertSentToTimes($enrolledOnly, ChallengeClosed::class, 1);
    Notification::assertNotSentTo($unrelatedUser, ChallengeClosed::class);
    Notification::assertNotSentTo($admin, ChallengeClosed::class);
});

it('propagates afterCommit to queued notification and mailable jobs', function (): void {
    Queue::fake();

    $candidate = User::factory()->candidate()->create();
    $challenge = Challenge::factory()->open()->create();
    $submission = Submission::factory()->create([
        'challenge_id' => $challenge->id,
        'candidate_id' => $candidate->id,
    ]);
    $invitation = EvaluatorInvitation::create([
        'challenge_id' => $challenge->id,
        'invited_by' => $challenge->created_by,
        'email' => 'avaliador@scorebench.test',
        'token_hash' => hash('sha256', 'secret-token'),
        'expires_at' => now()->addDays(3),
    ]);

    $candidate->notify(new SubmissionHomologationUpdated($submission));
    Mail::to($invitation->email)->send(new EvaluatorInvitationMail($invitation, 'secret-token'));

    Queue::assertPushed(
        SendQueuedNotifications::class,
        fn (SendQueuedNotifications $job): bool => $job->afterCommit === true
            && $job->notification instanceof SubmissionHomologationUpdated,
    );

    Queue::assertPushed(
        SendQueuedMailable::class,
        fn (SendQueuedMailable $job): bool => $job->afterCommit === true
            && $job->mailable instanceof EvaluatorInvitationMail,
    );
});
