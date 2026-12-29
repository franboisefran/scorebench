<?php

declare(strict_types=1);

use App\Models\Challenge;
use App\Models\ChallengeAmendment;
use App\Models\Submission;
use App\Models\User;
use App\Notifications\AppealDeadlineReminder;
use App\Notifications\ChallengeAmendmentPublished;
use App\Notifications\ChallengeClosed;
use App\Notifications\EvaluationsAllocated;
use App\Notifications\HomologationAppealResolved;
use App\Notifications\PendingEvaluationsReminder;
use App\Notifications\SubmissionDeadlineReminder;
use App\Notifications\SubmissionHomologationUpdated;
use App\Support\NotificationPreferences;
use Inertia\Testing\AssertableInertia as Assert;

it('renders and updates user email notification preferences', function (): void {
    $user = User::factory()->candidate()->create();

    $this->actingAs($user)
        ->get('/settings/notifications')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('settings/notifications')
            ->has('categories', 5)
            ->where('preferences.amendments', true)
            ->where('preferences.homologation', true)
            ->where('preferences.evaluations', true)
            ->where('preferences.challenge_results', true)
            ->where('preferences.reminders', true));

    $this->actingAs($user)
        ->patch('/settings/notifications', [
            'amendments' => false,
            'homologation' => true,
            'evaluations' => false,
            'challenge_results' => false,
            'reminders' => false,
        ])
        ->assertRedirect('/settings/notifications');

    $user->refresh();

    expect($user->wantsEmailFor(NotificationPreferences::CATEGORY_AMENDMENTS))->toBeFalse();
    expect($user->wantsEmailFor(NotificationPreferences::CATEGORY_HOMOLOGATION))->toBeTrue();
    expect($user->wantsEmailFor(NotificationPreferences::CATEGORY_EVALUATIONS))->toBeFalse();
    expect($user->wantsEmailFor(NotificationPreferences::CATEGORY_CHALLENGE_RESULTS))->toBeFalse();
    expect($user->wantsEmailFor(NotificationPreferences::CATEGORY_REMINDERS))->toBeFalse();
});

it('suppresses mail channel while keeping database channel when category email is disabled', function (): void {
    $user = User::factory()->evaluator()->create();
    $user->notification_preferences = [
        NotificationPreferences::CATEGORY_AMENDMENTS => false,
        NotificationPreferences::CATEGORY_HOMOLOGATION => false,
        NotificationPreferences::CATEGORY_EVALUATIONS => false,
        NotificationPreferences::CATEGORY_CHALLENGE_RESULTS => true,
        NotificationPreferences::CATEGORY_REMINDERS => false,
    ];
    $user->save();

    $challenge = Challenge::factory()->open()->create();
    $submission = Submission::factory()->create([
        'challenge_id' => $challenge->id,
        'candidate_id' => $user->id,
    ]);
    $amendment = ChallengeAmendment::create([
        'challenge_id' => $challenge->id,
        'author_id' => $challenge->created_by,
        'number' => 1,
        'reason' => 'Ajuste',
        'changes' => [['field' => 'title', 'label' => 'Título', 'from' => 'A', 'to' => 'B']],
    ]);

    expect((new ChallengeAmendmentPublished($challenge, $amendment))->via($user))->toBe(['database']);
    expect((new SubmissionHomologationUpdated($submission))->via($user))->toBe(['database']);
    expect((new HomologationAppealResolved($submission))->via($user))->toBe(['database']);
    expect((new EvaluationsAllocated($challenge, 2))->via($user))->toBe(['database']);
    expect((new ChallengeClosed($challenge))->via($user))->toBe(['database', 'mail']);
    expect((new SubmissionDeadlineReminder($challenge))->via($user))->toBe(['database']);
    expect((new AppealDeadlineReminder($submission))->via($user))->toBe(['database']);
    expect((new PendingEvaluationsReminder($challenge, 2))->via($user))->toBe(['database']);
});
