<?php

declare(strict_types=1);

use App\Actions\Certificates\SubmissionCertificateAction;
use App\Actions\Challenges\TransitionChallengeStatusAction;
use App\Actions\Invitations\AcceptEvaluatorInvitationAction;
use App\Actions\Invitations\InviteEvaluatorAction;
use App\Domain\Evaluation\Exceptions\InvalidFormulaException;
use App\Domain\Evaluation\Exceptions\InvitationException;
use App\Domain\Evaluation\Services\FormulaEngine;
use App\Enums\ChallengeStatus;
use App\Enums\HomologationStatus;
use App\Enums\SubmissionFormat;
use App\Enums\UserRole;
use App\Models\Challenge;
use App\Models\EvaluationAssignment;
use App\Models\Submission;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;

it('accepts uppercase variable keys and enforces formula safety limits', function (): void {
    $engine = new FormulaEngine;

    expect($engine->evaluate('(Code_Quality * 0.6) + (Arch_Score * 0.4)', [
        'Code_Quality' => 10,
        'Arch_Score' => 5,
    ]))->toBe(8.0);

    $tooLong = str_repeat('a + ', 130).'a';
    expect(fn () => $engine->validate($tooLong, ['a']))
        ->toThrow(InvalidFormulaException::class);

    $tooDeep = str_repeat('(', 21).'a'.str_repeat(')', 21);
    expect(fn () => $engine->validate($tooDeep, ['a']))
        ->toThrow(InvalidFormulaException::class);
});

it('keeps certificate verification code stable after challenge updates in another year', function (): void {
    $challenge = Challenge::factory()->evaluating()->create();
    $submission = Submission::factory()->for($challenge)->create();

    app(TransitionChallengeStatusAction::class)->execute($challenge, ChallengeStatus::CLOSED);
    $challenge->refresh();

    expect($challenge->closed_at)->not->toBeNull();

    $certificateAction = app(SubmissionCertificateAction::class);
    $originalCode = $certificateAction->makeVerificationCode($submission);

    // Simula uma atualização no registro do desafio em outro ano
    Challenge::whereKey($challenge->id)->update([
        'updated_at' => now()->addYears(2),
    ]);

    $submission->refresh();

    expect($certificateAction->makeVerificationCode($submission))->toBe($originalCode)
        ->and($certificateAction->verify($originalCode))->not->toBeNull();
});

it('sends nosniff header when downloading challenge briefing and submission archive', function (): void {
    Storage::fake('local');

    Storage::disk('local')->put('challenges/briefings/spec.pdf', '%PDF-1.4 fake');
    Storage::disk('local')->put('submissions/archives/project.zip', 'PK fake zip');

    $admin = User::factory()->admin()->create();
    $candidate = User::factory()->candidate()->create();

    $challenge = Challenge::factory()->open()->create([
        'briefing_path' => 'challenges/briefings/spec.pdf',
        'briefing_original_name' => 'spec.pdf',
    ]);

    $submission = Submission::factory()->for($challenge)->for($candidate, 'candidate')->create([
        'archive_path' => 'submissions/archives/project.zip',
        'archive_original_name' => 'project.zip',
    ]);

    $this->actingAs($admin)
        ->get(route('challenges.briefing', $challenge))
        ->assertOk()
        ->assertHeader('X-Content-Type-Options', 'nosniff');

    $this->actingAs($candidate)
        ->get(route('submissions.archive', $submission))
        ->assertOk()
        ->assertHeader('X-Content-Type-Options', 'nosniff');
});

it('prevents the last remaining admin from deleting their own account', function (): void {
    $onlyAdmin = User::factory()->admin()->create();

    $this->actingAs($onlyAdmin)
        ->delete(route('profile.destroy'), ['password' => 'password'])
        ->assertSessionHasErrors('password');

    expect(User::find($onlyAdmin->id))->not->toBeNull();

    // Com um segundo admin no sistema, a exclusão é permitida
    User::factory()->admin()->create();

    $this->actingAs($onlyAdmin)
        ->delete(route('profile.destroy'), ['password' => 'password'])
        ->assertRedirect('/');

    expect(User::find($onlyAdmin->id))->toBeNull();
});

it('rate limits public certificate verification endpoint', function (): void {
    for ($i = 0; $i < 30; $i++) {
        $this->get(route('certificates.verify'))->assertOk();
    }

    $this->get(route('certificates.verify'))->assertStatus(429);
});

it('rejects certificate verification for rejected submissions even with a valid hmac code', function (): void {
    $challenge = Challenge::factory()->closed()->create();
    $rejectedSubmission = Submission::factory()->rejected()->for($challenge)->create();

    $certificateAction = app(SubmissionCertificateAction::class);
    $code = $certificateAction->makeVerificationCode($rejectedSubmission);

    expect($certificateAction->verify($code))->toBeNull();
});

it('masks submission archive filename during blind review for evaluators', function (): void {
    Storage::fake('local');
    Storage::disk('local')->put('submissions/archives/joao-silva.zip', 'PK fake zip');

    $admin = User::factory()->admin()->create();
    $evaluator = User::factory()->evaluator()->create();
    $challenge = Challenge::factory()->evaluating()->create(['blind_review' => true]);
    $challenge->evaluators()->attach($evaluator->id);

    $submission = Submission::factory()->for($challenge)->create([
        'archive_path' => 'submissions/archives/joao-silva.zip',
        'archive_original_name' => 'joao-silva-solucao.zip',
    ]);

    EvaluationAssignment::factory()
        ->forSubmission($submission)
        ->create(['evaluator_id' => $evaluator->id]);

    $this->actingAs($evaluator)
        ->get(route('submissions.archive', $submission))
        ->assertOk()
        ->assertDownload("submissao-{$submission->id}.zip")
        ->assertHeader('X-Content-Type-Options', 'nosniff');

    $this->actingAs($admin)
        ->get(route('submissions.archive', $submission))
        ->assertOk()
        ->assertDownload('joao-silva-solucao.zip');

    $challenge->update(['status' => ChallengeStatus::CLOSED, 'closed_at' => now()]);

    $this->actingAs($evaluator)
        ->get(route('submissions.archive', $submission))
        ->assertOk()
        ->assertDownload('joao-silva-solucao.zip');
});

it('matches existing evaluator emails case-insensitively during invitations', function (): void {
    Mail::fake();

    $admin = User::factory()->admin()->create();
    User::factory()->candidate()->create(['email' => 'Candidato@ScoreBench.Test']);
    $evaluator = User::factory()->evaluator()->create(['email' => 'Avaliador@ScoreBench.Test']);
    $challenge = Challenge::factory()->create(['status' => ChallengeStatus::DRAFT]);

    expect(fn () => app(InviteEvaluatorAction::class)->execute(
        inviter: $admin,
        challenge: $challenge,
        email: 'candidato@scorebench.test',
    ))->toThrow(InvitationException::class);

    $invitation = app(InviteEvaluatorAction::class)->execute(
        inviter: $admin,
        challenge: $challenge,
        email: 'avaliador@scorebench.test',
    );

    $result = app(AcceptEvaluatorInvitationAction::class)->executeForInvitation($invitation);

    expect($result['createdNewUser'])->toBeFalse()
        ->and($result['user']->id)->toBe($evaluator->id)
        ->and($challenge->evaluators()->whereKey($evaluator->id)->exists())->toBeTrue();
});

it('rate limits pdf export endpoints and sends nosniff header', function (): void {
    $admin = User::factory()->admin()->create();
    $challenge = Challenge::factory()->closed()->create();

    for ($i = 0; $i < 15; $i++) {
        $response = $this->actingAs($admin)
            ->get(route('challenges.ranking.pdf', $challenge))
            ->assertOk();

        if ($i === 0) {
            $response->assertHeader('X-Content-Type-Options', 'nosniff');
        }
    }

    $this->actingAs($admin)
        ->get(route('challenges.ranking.pdf', $challenge))
        ->assertStatus(429);
});

it('rejects formulas whose evaluation overflows to infinity or nan', function (): void {
    $engine = new FormulaEngine;
    $overflowFormula = implode(' * ', array_fill(0, 20, '100000000000000000000'));

    expect(fn () => $engine->evaluate($overflowFormula, []))
        ->toThrow(InvalidFormulaException::class);
});

it('attaches baseline security headers to web responses', function (): void {
    $this->get(route('home'))
        ->assertOk()
        ->assertHeader('X-Frame-Options', 'DENY')
        ->assertHeader('X-Content-Type-Options', 'nosniff')
        ->assertHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
        ->assertHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
});

it('blocks open redirects when marking a notification as read', function (string $maliciousRedirect): void {
    $user = User::factory()->candidate()->create();

    $notification = $user->notifications()->create([
        'id' => (string) Str::uuid(),
        'type' => 'App\\Notifications\\ChallengeAmendmentPublished',
        'data' => ['message' => 'Retificação publicada'],
    ]);

    $this->actingAs($user)
        ->from(route('dashboard'))
        ->post(route('notifications.read', $notification->id), [
            'redirect' => $maliciousRedirect,
        ])
        ->assertRedirect(route('dashboard'));

    expect($notification->fresh()->read_at)->not->toBeNull();
})->with([
    'protocol-relative url' => ['//evil.example/phish'],
    'backslash bypass' => ['/\\evil.example/phish'],
    'absolute https url' => ['https://evil.example/phish'],
    'javascript scheme' => ['javascript:alert(1)'],
    'crlf injection' => ["/challenges\r\nLocation: https://evil.example"],
]);

it('allows safe internal path redirects when marking a notification as read', function (): void {
    $user = User::factory()->candidate()->create();

    $notification = $user->notifications()->create([
        'id' => (string) Str::uuid(),
        'type' => 'App\\Notifications\\ChallengeAmendmentPublished',
        'data' => ['message' => 'Retificação publicada'],
    ]);

    $this->actingAs($user)
        ->from(route('dashboard'))
        ->post(route('notifications.read', $notification->id), [
            'redirect' => '/challenges?tab=open',
        ])
        ->assertRedirect('/challenges?tab=open');
});

it('renders not_found state gracefully when invitation belongs to a soft-deleted challenge', function (): void {
    Mail::fake();

    $admin = User::factory()->admin()->create();
    $challenge = Challenge::factory()->open()->create(['created_by' => $admin->id]);
    $plainToken = Str::random(48);

    $invitation = app(InviteEvaluatorAction::class)->execute(
        inviter: $admin,
        challenge: $challenge,
        email: 'convidada@scorebench.test',
        name: 'Avaliadora Convidada',
    );

    $invitation->forceFill([
        'token_hash' => hash('sha256', $plainToken),
    ])->save();

    $challenge->delete();

    $this->get(route('invitations.show', $plainToken))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('invitations/show')
            ->where('state', 'not_found')
            ->where('invitation', null));
});

it('rejects oversized certificate verification codes as invalid', function (): void {
    $oversizedCode = str_repeat('A', 200);

    $this->get(route('certificates.verify', ['code' => $oversizedCode]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('certificates/verify')
            ->where('status', 'invalid')
            ->where('certificate', null));
});

it('prohibits repository_url on archive-only blind challenges and rejects non-zip extensions', function (): void {
    Storage::fake('local');

    $candidate = User::factory()->candidate()->create();
    $challenge = Challenge::factory()->open()->create([
        'blind_review' => true,
        'submission_format' => SubmissionFormat::ARCHIVE,
    ]);
    $challenge->enrolledCandidates()->attach($candidate->id, ['enrolled_at' => now()]);

    $this->actingAs($candidate)
        ->post(route('challenges.submissions.store', $challenge), [
            'title' => 'Entrega com repo indevido',
            'repository_url' => 'https://github.com/candidato-identificavel/repo',
            'archive' => UploadedFile::fake()->create('solucao.zip', 64, 'application/zip'),
        ])
        ->assertSessionHasErrors('repository_url');

    $this->actingAs($candidate)
        ->post(route('challenges.submissions.store', $challenge), [
            'title' => 'Entrega disfarçada de zip',
            'archive' => UploadedFile::fake()->create('payload.docx', 64, 'application/zip'),
        ])
        ->assertSessionHasErrors('archive');

    expect(Submission::query()->where('challenge_id', $challenge->id)->exists())->toBeFalse();
});

it('rejects closure_document uploads on non-closing status transitions without leaving orphan files', function (): void {
    Storage::fake('local');

    $admin = User::factory()->admin()->create();
    $evaluator = User::factory()->evaluator()->create();
    $challenge = Challenge::factory()->create([
        'created_by' => $admin->id,
        'status' => ChallengeStatus::DRAFT,
        'evaluators_per_submission' => 1,
    ]);
    $challenge->evaluators()->attach($evaluator->id);

    $this->actingAs($admin)
        ->patch(route('challenges.status.update', $challenge), [
            'status' => ChallengeStatus::OPEN->value,
            'closure_document' => UploadedFile::fake()->create('ata.pdf', 120, 'application/pdf'),
        ])
        ->assertSessionHasErrors('closure_document');

    expect(Storage::disk('local')->allFiles('challenges/closures'))->toBeEmpty();
});

it('rejects invitation acceptance gracefully when challenge is soft-deleted', function (): void {
    Mail::fake();

    $admin = User::factory()->admin()->create();
    $challenge = Challenge::factory()->open()->create(['created_by' => $admin->id]);
    $plainToken = Str::random(48);

    $invitation = app(InviteEvaluatorAction::class)->execute(
        inviter: $admin,
        challenge: $challenge,
        email: 'Convidada@ScoreBench.Test',
        name: 'Avaliadora Convidada',
    );

    $invitation->forceFill([
        'token_hash' => hash('sha256', $plainToken),
    ])->save();

    $challenge->delete();

    $this->post(route('invitations.accept', $plainToken), [
        'name' => 'Avaliadora Convidada',
        'password' => 'StrongPass1!',
        'password_confirmation' => 'StrongPass1!',
    ])->assertSessionHasErrors('invitation');
});

it('applies rate limiting headers to sensitive auth and account settings routes', function (): void {
    $user = User::factory()->candidate()->create();

    $this->post(route('password.email'), ['email' => 'nobody@scorebench.test'])
        ->assertHeader('X-RateLimit-Limit', '6');

    $this->actingAs($user)
        ->put(route('password.update'), [
            'current_password' => 'wrong-password',
            'password' => 'NewStrongPass1!',
            'password_confirmation' => 'NewStrongPass1!',
        ])
        ->assertHeader('X-RateLimit-Limit', '6');

    $this->actingAs($user)
        ->patch(route('profile.details.update'), ['headline' => 'Dev'])
        ->assertHeader('X-RateLimit-Limit', '20');
});

it('prevents mass assignment of user role', function (): void {
    $user = new User([
        'name' => 'Tentativa Mass Assignment',
        'email' => 'mass@scorebench.test',
        'password' => 'StrongPass1!',
        'role' => UserRole::ADMIN,
    ]);

    expect($user->role)->toBeNull();
});

it('prohibits demo_url on blind review challenges', function (): void {
    Storage::fake('local');

    $candidate = User::factory()->candidate()->create();
    $challenge = Challenge::factory()->open()->create([
        'blind_review' => true,
        'submission_format' => SubmissionFormat::ARCHIVE,
    ]);
    $challenge->enrolledCandidates()->attach($candidate->id, ['enrolled_at' => now()]);

    $this->actingAs($candidate)
        ->post(route('challenges.submissions.store', $challenge), [
            'title' => 'Entrega com demo identificável',
            'demo_url' => 'https://joao-silva.vercel.app',
            'archive' => UploadedFile::fake()->create('solucao.zip', 64, 'application/zip'),
        ])
        ->assertSessionHasErrors('demo_url');
});

it('masks demo_url during blind review and blocks demo_url on blind appeal resubmission', function (): void {
    $admin = User::factory()->admin()->create();
    $evaluator = User::factory()->evaluator()->create();
    $candidate = User::factory()->candidate()->create();

    $challenge = Challenge::factory()->evaluating()->create([
        'created_by' => $admin->id,
        'blind_review' => true,
        'submission_format' => SubmissionFormat::ARCHIVE,
    ]);
    $challenge->evaluators()->attach($evaluator->id);

    $submission = Submission::factory()->create([
        'challenge_id' => $challenge->id,
        'candidate_id' => $candidate->id,
        'demo_url' => 'https://candidato-secreto.vercel.app',
        'homologation_status' => HomologationStatus::APPROVED,
    ]);

    $assignment = EvaluationAssignment::factory()->create([
        'challenge_id' => $challenge->id,
        'submission_id' => $submission->id,
        'evaluator_id' => $evaluator->id,
    ]);

    $this->actingAs($evaluator)
        ->get(route('evaluations.show', $assignment))
        ->assertOk()
        ->assertInertia(fn ($page) => $page->where('submission.demo_url', null));

    $this->actingAs($evaluator)
        ->get(route('submissions.show', $submission))
        ->assertOk()
        ->assertInertia(fn ($page) => $page->where('submission.demo_url', null));

    $rejectedSubmission = Submission::factory()->create([
        'challenge_id' => $challenge->id,
        'candidate_id' => User::factory()->candidate()->create()->id,
        'homologation_status' => HomologationStatus::REJECTED,
        'homologation_appeal_allowed' => true,
        'homologation_allow_resubmission' => true,
        'homologation_appeal_deadline' => now()->addDay(),
    ]);

    $this->actingAs($rejectedSubmission->candidate)
        ->post(route('submissions.appeal.store', $rejectedSubmission), [
            'reason' => 'Justificativa valida com mais de dez caracteres.',
            'demo_url' => 'https://vazamento-identidade.vercel.app',
        ])
        ->assertSessionHasErrors('demo_url');
});
