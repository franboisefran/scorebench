<?php

declare(strict_types=1);

use App\Enums\AssignmentStatus;
use App\Enums\ChallengeDifficulty;
use App\Enums\ChallengeStatus;
use App\Enums\SubmissionFormat;
use App\Enums\UserRole;
use App\Models\Challenge;
use App\Models\EvaluationAssignment;
use App\Models\Submission;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

uses(RefreshDatabase::class);

it('stores challenge metadata and briefing file and protects briefing download by policy', function (): void {
    Storage::fake();

    $admin = User::factory()->create(['role' => UserRole::ADMIN]);
    $candidate = User::factory()->create(['role' => UserRole::CANDIDATE]);
    $briefing = UploadedFile::fake()->create('especificacao-api.pdf', 120, 'application/pdf');

    $this->actingAs($admin)
        ->post(route('challenges.store'), [
            'title' => 'API de Agendamento de Salas',
            'description' => 'Implemente a API REST seguindo o documento anexo.',
            'track' => 'Back-end',
            'difficulty' => ChallengeDifficulty::INTERMEDIATE->value,
            'allowed_languages' => ['PHP', 'Laravel', 'PHP'],
            'submission_format' => SubmissionFormat::BOTH->value,
            'submission_deadline' => now()->addDays(5)->format('Y-m-d\TH:i'),
            'starter_url' => 'https://github.com/scorebench/starter-salas',
            'briefing' => $briefing,
            'formula' => '(arquitetura * 0.6) + (testes * 0.4)',
            'evaluators_per_submission' => 2,
            'status' => ChallengeStatus::DRAFT->value,
            'criteria' => [
                ['name' => 'Arquitetura', 'key' => 'arquitetura', 'min_score' => 0, 'max_score' => 10, 'sort_order' => 1],
                ['name' => 'Testes', 'key' => 'testes', 'min_score' => 0, 'max_score' => 10, 'sort_order' => 2],
            ],
        ])
        ->assertSessionHasNoErrors()
        ->assertRedirect();

    $challenge = Challenge::query()->where('title', 'API de Agendamento de Salas')->firstOrFail();

    expect($challenge->track)->toBe('Back-end')
        ->and($challenge->difficulty)->toBe(ChallengeDifficulty::INTERMEDIATE)
        ->and($challenge->allowed_languages)->toBe(['PHP', 'Laravel'])
        ->and($challenge->submission_format)->toBe(SubmissionFormat::BOTH)
        ->and($challenge->starter_url)->toBe('https://github.com/scorebench/starter-salas')
        ->and($challenge->briefing_original_name)->toBe('especificacao-api.pdf')
        ->and($challenge->hasBriefing())->toBeTrue();

    Storage::assertExists((string) $challenge->briefing_path);

    // Em rascunho: admin consegue baixar, candidato recebe 403
    $this->actingAs($admin)
        ->get(route('challenges.briefing', $challenge))
        ->assertOk()
        ->assertDownload('especificacao-api.pdf');

    $this->actingAs($candidate)
        ->get(route('challenges.briefing', $challenge))
        ->assertForbidden();

    // Após abrir: candidato consegue baixar
    $challenge->update(['status' => ChallengeStatus::OPEN]);

    $this->actingAs($candidate)
        ->get(route('challenges.briefing', $challenge))
        ->assertOk()
        ->assertDownload('especificacao-api.pdf');
});

it('enforces repository-only submission format', function (): void {
    Storage::fake();

    $admin = User::factory()->create(['role' => UserRole::ADMIN]);
    $candidate = User::factory()->create(['role' => UserRole::CANDIDATE]);

    $challenge = Challenge::create([
        'created_by' => $admin->id,
        'title' => 'Desafio Git Only',
        'slug' => 'desafio-git-only',
        'formula' => 'codigo',
        'evaluators_per_submission' => 1,
        'status' => ChallengeStatus::OPEN,
        'submission_format' => SubmissionFormat::REPOSITORY,
    ]);

    $challenge->enrolledCandidates()->attach($candidate->id, ['enrolled_at' => now()]);

    // Sem URL e com .zip -> rejeita ambos
    $this->actingAs($candidate)
        ->post(route('challenges.submissions.store', $challenge), [
            'title' => 'Minha entrega',
            'archive' => UploadedFile::fake()->create('projeto.zip', 150, 'application/zip'),
        ])
        ->assertSessionHasErrors(['repository_url', 'archive']);

    // Com URL válida -> aceita
    $this->actingAs($candidate)
        ->post(route('challenges.submissions.store', $challenge), [
            'title' => 'Minha entrega',
            'repository_url' => 'https://github.com/candidato/desafio-git-only',
            'tech_stack' => 'PHP 8.3, Laravel 11',
            'demo_url' => 'https://demo.scorebench.test',
        ])
        ->assertSessionHasNoErrors()
        ->assertRedirect(route('challenges.show', $challenge));

    $submission = Submission::query()->where('challenge_id', $challenge->id)->firstOrFail();

    expect($submission->tech_stack)->toBe('PHP 8.3, Laravel 11')
        ->and($submission->demo_url)->toBe('https://demo.scorebench.test');
});

it('enforces archive-only format and protects archive downloads by submission policy', function (): void {
    Storage::fake();

    $admin = User::factory()->create(['role' => UserRole::ADMIN]);
    $owner = User::factory()->create(['role' => UserRole::CANDIDATE]);
    $otherCandidate = User::factory()->create(['role' => UserRole::CANDIDATE]);
    $assignedEvaluator = User::factory()->create(['role' => UserRole::EVALUATOR]);
    $unassignedEvaluator = User::factory()->create(['role' => UserRole::EVALUATOR]);

    $challenge = Challenge::create([
        'created_by' => $admin->id,
        'title' => 'Desafio Zip Only',
        'slug' => 'desafio-zip-only',
        'formula' => 'codigo',
        'evaluators_per_submission' => 1,
        'status' => ChallengeStatus::OPEN,
        'submission_format' => SubmissionFormat::ARCHIVE,
    ]);

    $challenge->enrolledCandidates()->attach($owner->id, ['enrolled_at' => now()]);

    // Sem arquivo .zip -> erro de validação
    $this->actingAs($owner)
        ->post(route('challenges.submissions.store', $challenge), [
            'title' => 'Entrega sem zip',
            'repository_url' => 'https://github.com/candidato/repo',
        ])
        ->assertSessionHasErrors('archive');

    // Com arquivo .zip -> aceita e salva no Storage
    $archive = UploadedFile::fake()->create('solucao-api.zip', 250, 'application/zip');

    $this->actingAs($owner)
        ->post(route('challenges.submissions.store', $challenge), [
            'title' => 'Entrega compactada',
            'archive' => $archive,
            'tech_stack' => 'Node 22, TypeScript',
        ])
        ->assertSessionHasNoErrors()
        ->assertRedirect(route('challenges.show', $challenge));

    $submission = Submission::query()->where('challenge_id', $challenge->id)->firstOrFail();

    expect($submission->hasArchive())->toBeTrue()
        ->and($submission->archive_original_name)->toBe('solucao-api.zip');

    Storage::assertExists((string) $submission->archive_path);

    EvaluationAssignment::create([
        'challenge_id' => $challenge->id,
        'submission_id' => $submission->id,
        'evaluator_id' => $assignedEvaluator->id,
        'status' => AssignmentStatus::PENDING,
    ]);

    // Autorizados: dono, admin e avaliador alocado
    $this->actingAs($owner)
        ->get(route('submissions.archive', $submission))
        ->assertOk()
        ->assertDownload('solucao-api.zip');

    $this->actingAs($admin)
        ->get(route('submissions.archive', $submission))
        ->assertOk()
        ->assertDownload('solucao-api.zip');

    $this->actingAs($assignedEvaluator)
        ->get(route('submissions.archive', $submission))
        ->assertOk()
        ->assertDownload('solucao-api.zip');

    // Não autorizados: outro candidato e avaliador não alocado
    $this->actingAs($otherCandidate)
        ->get(route('submissions.archive', $submission))
        ->assertForbidden();

    $this->actingAs($unassignedEvaluator)
        ->get(route('submissions.archive', $submission))
        ->assertForbidden();
});

it('requires either repository url or zip archive when format is both', function (): void {
    Storage::fake();

    $admin = User::factory()->create(['role' => UserRole::ADMIN]);
    $candidate = User::factory()->create(['role' => UserRole::CANDIDATE]);

    $challenge = Challenge::create([
        'created_by' => $admin->id,
        'title' => 'Desafio Flexível',
        'slug' => 'desafio-flexivel',
        'formula' => 'codigo',
        'evaluators_per_submission' => 1,
        'status' => ChallengeStatus::OPEN,
        'submission_format' => SubmissionFormat::BOTH,
    ]);

    $challenge->enrolledCandidates()->attach($candidate->id, ['enrolled_at' => now()]);

    // Nem URL nem arquivo -> erro
    $this->actingAs($candidate)
        ->post(route('challenges.submissions.store', $challenge), [
            'title' => 'Entrega vazia',
        ])
        ->assertSessionHasErrors(['repository_url', 'archive']);

    // Apenas .zip -> aceito
    $this->actingAs($candidate)
        ->post(route('challenges.submissions.store', $challenge), [
            'title' => 'Entrega via zip',
            'archive' => UploadedFile::fake()->create('entrega.zip', 100, 'application/zip'),
        ])
        ->assertSessionHasNoErrors()
        ->assertRedirect(route('challenges.show', $challenge));
});

it('blocks submissions after the challenge deadline has passed', function (): void {
    $admin = User::factory()->create(['role' => UserRole::ADMIN]);
    $candidate = User::factory()->create(['role' => UserRole::CANDIDATE]);

    $challenge = Challenge::create([
        'created_by' => $admin->id,
        'title' => 'Desafio Expirado',
        'slug' => 'desafio-expirado',
        'formula' => 'codigo',
        'evaluators_per_submission' => 1,
        'status' => ChallengeStatus::OPEN,
        'submission_format' => SubmissionFormat::REPOSITORY,
        'submission_deadline' => now()->subMinute(),
    ]);

    $this->actingAs($candidate)
        ->post(route('challenges.submissions.store', $challenge), [
            'title' => 'Entrega atrasada',
            'repository_url' => 'https://github.com/candidato/atrasada',
        ])
        ->assertForbidden();

    expect(Submission::query()->where('challenge_id', $challenge->id)->exists())->toBeFalse();
});
