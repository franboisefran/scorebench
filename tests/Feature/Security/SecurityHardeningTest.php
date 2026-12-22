<?php

declare(strict_types=1);

use App\Actions\Certificates\SubmissionCertificateAction;
use App\Actions\Challenges\TransitionChallengeStatusAction;
use App\Domain\Evaluation\Exceptions\InvalidFormulaException;
use App\Domain\Evaluation\Services\FormulaEngine;
use App\Enums\ChallengeStatus;
use App\Models\Challenge;
use App\Models\Submission;
use App\Models\User;
use Illuminate\Support\Facades\Storage;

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
