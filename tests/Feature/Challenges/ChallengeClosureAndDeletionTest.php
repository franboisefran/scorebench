<?php

declare(strict_types=1);

use App\Actions\Certificates\SubmissionCertificateAction;
use App\Enums\ChallengeStatus;
use App\Enums\HomologationStatus;
use App\Enums\UserRole;
use App\Models\Challenge;
use App\Models\Criterion;
use App\Models\Submission;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

it('hard deletes a draft challenge and removes its briefing file from storage', function (): void {
    Storage::fake();

    $admin = User::factory()->create(['role' => UserRole::ADMIN, 'email_verified_at' => now()]);
    $briefingPath = UploadedFile::fake()->create('edital.pdf', 120, 'application/pdf')->store('challenges/briefings');

    $challenge = Challenge::factory()->create([
        'created_by' => $admin->id,
        'status' => ChallengeStatus::DRAFT,
        'briefing_path' => $briefingPath,
        'briefing_original_name' => 'edital.pdf',
    ]);

    $this->actingAs($admin)
        ->delete(route('challenges.destroy', $challenge))
        ->assertRedirect(route('challenges.index'));

    expect(Challenge::withTrashed()->find($challenge->id))->toBeNull();
    Storage::assertMissing($briefingPath);
});

it('blocks deleting open or evaluating challenges', function (ChallengeStatus $status): void {
    $admin = User::factory()->create(['role' => UserRole::ADMIN, 'email_verified_at' => now()]);
    $challenge = Challenge::factory()->create([
        'created_by' => $admin->id,
        'status' => $status,
    ]);

    $this->actingAs($admin)
        ->delete(route('challenges.destroy', $challenge), [
            'confirmation_slug' => $challenge->slug,
        ])
        ->assertSessionHasErrors('delete');

    expect(Challenge::query()->find($challenge->id))->not->toBeNull();
})->with([
    'open' => [ChallengeStatus::OPEN],
    'evaluating' => [ChallengeStatus::EVALUATING],
]);

it('requires slug confirmation to close an open challenge early and stores reason and PDF document', function (): void {
    Storage::fake();

    $admin = User::factory()->create(['role' => UserRole::ADMIN, 'email_verified_at' => now()]);
    $challenge = Challenge::factory()->create([
        'created_by' => $admin->id,
        'status' => ChallengeStatus::OPEN,
    ]);

    $this->actingAs($admin)
        ->patch(route('challenges.status.update', $challenge), [
            'status' => ChallengeStatus::CLOSED->value,
        ])
        ->assertSessionHasErrors('confirmation_slug');

    $pdf = UploadedFile::fake()->create('ata-encerramento.pdf', 150, 'application/pdf');

    $this->actingAs($admin)
        ->post(route('challenges.status.update', $challenge), [
            '_method' => 'patch',
            'status' => ChallengeStatus::CLOSED->value,
            'confirmation_slug' => $challenge->slug,
            'closure_reason' => 'Cancelado por retificação oficial do edital.',
            'closure_document' => $pdf,
        ])
        ->assertRedirect(route('challenges.show', $challenge));

    $challenge->refresh();

    expect($challenge->status)->toBe(ChallengeStatus::CLOSED);
    expect($challenge->closed_at)->not->toBeNull();
    expect($challenge->closure_reason)->toBe('Cancelado por retificação oficial do edital.');
    expect($challenge->closure_document_path)->not->toBeNull();
    Storage::assertExists((string) $challenge->closure_document_path);

    $this->actingAs($admin)
        ->get(route('challenges.closure-document', $challenge))
        ->assertOk();
});

it('enforces cooldown and slug confirmation for soft deleting closed challenges while keeping certificate verification valid', function (): void {
    config()->set('scorebench.closed_challenge_delete_after_days', 30);

    $admin = User::factory()->create(['role' => UserRole::ADMIN, 'email_verified_at' => now()]);
    $candidate = User::factory()->create(['role' => UserRole::CANDIDATE, 'email_verified_at' => now()]);

    $challenge = Challenge::factory()->create([
        'created_by' => $admin->id,
        'status' => ChallengeStatus::CLOSED,
        'closed_at' => now()->subDays(10),
        'formula' => 'codigo',
    ]);

    Criterion::create([
        'challenge_id' => $challenge->id,
        'name' => 'Código',
        'key' => 'codigo',
        'min_score' => 0,
        'max_score' => 10,
        'sort_order' => 1,
    ]);

    $submission = Submission::create([
        'challenge_id' => $challenge->id,
        'candidate_id' => $candidate->id,
        'title' => 'Entrega Certificada',
        'repository_url' => 'https://github.com/scorebench/certificada',
        'submitted_at' => now()->subDays(15),
        'homologation_status' => HomologationStatus::APPROVED,
    ]);

    $code = app(SubmissionCertificateAction::class)->makeVerificationCode($submission);

    // Dentro dos 30 dias: bloqueado
    $this->actingAs($admin)
        ->delete(route('challenges.destroy', $challenge), [
            'confirmation_slug' => $challenge->slug,
        ])
        ->assertSessionHasErrors('delete');

    // Após 30 dias sem slug correto: bloqueado
    $challenge->update(['closed_at' => now()->subDays(31)]);

    $this->actingAs($admin)
        ->delete(route('challenges.destroy', $challenge), [
            'confirmation_slug' => 'slug-errado',
        ])
        ->assertSessionHasErrors('delete');

    // Após 30 dias com slug correto: soft delete
    $this->actingAs($admin)
        ->delete(route('challenges.destroy', $challenge), [
            'confirmation_slug' => $challenge->slug,
        ])
        ->assertRedirect(route('challenges.index'));

    expect(Challenge::query()->find($challenge->id))->toBeNull();
    expect(Challenge::withTrashed()->find($challenge->id)?->deleted_at)->not->toBeNull();

    // Validação pública do certificado continua funcionando após o soft delete
    $verified = app(SubmissionCertificateAction::class)->verify($code);
    expect($verified)->not->toBeNull();
    expect($verified['verificationCode'])->toBe($code);
    expect($verified['candidateName'])->toBe($candidate->name);
});

it('forbids non-admin users from deleting challenges', function (): void {
    $evaluator = User::factory()->create(['role' => UserRole::EVALUATOR, 'email_verified_at' => now()]);
    $challenge = Challenge::factory()->create(['status' => ChallengeStatus::DRAFT]);

    $this->actingAs($evaluator)
        ->delete(route('challenges.destroy', $challenge))
        ->assertForbidden();
});
