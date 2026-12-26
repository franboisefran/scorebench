<?php

declare(strict_types=1);

use App\Enums\ChallengeDifficulty;
use App\Enums\ChallengeStatus;
use App\Enums\SubmissionFormat;
use App\Enums\UserRole;
use App\Models\Challenge;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

uses(RefreshDatabase::class);

it('allows admin to edit all fields, criteria, formula, and briefing on a draft challenge without overwriting confirmed board', function (): void {
    Storage::fake();

    $admin = User::factory()->create(['role' => UserRole::ADMIN]);
    $evaluatorA = User::factory()->create(['role' => UserRole::EVALUATOR]);

    $oldPath = UploadedFile::fake()->create('antigo.pdf', 100, 'application/pdf')->store('challenges/briefings');

    $challenge = Challenge::create([
        'created_by' => $admin->id,
        'title' => 'Desafio Original',
        'slug' => 'desafio-original',
        'formula' => 'codigo',
        'evaluators_per_submission' => 1,
        'status' => ChallengeStatus::DRAFT,
        'submission_format' => SubmissionFormat::REPOSITORY,
        'briefing_path' => $oldPath,
        'briefing_original_name' => 'antigo.pdf',
        'briefing_size' => 1024,
    ]);

    $challenge->criteria()->create([
        'name' => 'Código',
        'key' => 'codigo',
        'min_score' => 0,
        'max_score' => 10,
        'sort_order' => 1,
    ]);
    $challenge->evaluators()->attach([$evaluatorA->id]);

    $this->actingAs($admin)
        ->get(route('challenges.edit', $challenge))
        ->assertOk()
        ->assertInertia(fn (Assert $page): Assert => $page
            ->component('challenges/edit')
            ->where('challenge.can_edit_structure', true));

    $newBriefing = UploadedFile::fake()->create('novo-edital.pdf', 150, 'application/pdf');

    $this->actingAs($admin)
        ->put(route('challenges.update', $challenge), [
            'title' => 'Desafio Atualizado',
            'description' => 'Nova descrição detalhada',
            'track' => 'Full-Stack',
            'difficulty' => ChallengeDifficulty::ADVANCED->value,
            'allowed_languages' => ['PHP', 'TypeScript'],
            'submission_format' => SubmissionFormat::BOTH->value,
            'submission_deadline' => now()->addDays(7)->format('Y-m-d\TH:i'),
            'invitation_deadline' => now()->addDays(3)->format('Y-m-d\TH:i'),
            'starter_url' => 'https://github.com/scorebench/starter-v2',
            'briefing' => $newBriefing,
            'formula' => '(arquitetura * 0.7) + (testes * 0.3)',
            'evaluators_per_submission' => 2,
            'criteria' => [
                ['name' => 'Arquitetura', 'key' => 'arquitetura', 'min_score' => 0, 'max_score' => 10, 'sort_order' => 1],
                ['name' => 'Testes', 'key' => 'testes', 'min_score' => 0, 'max_score' => 10, 'sort_order' => 2],
            ],
        ])
        ->assertSessionHasNoErrors()
        ->assertRedirect(route('challenges.show', $challenge));

    $challenge->refresh()->load(['criteria', 'evaluators']);

    expect($challenge->title)->toBe('Desafio Atualizado')
        ->and($challenge->slug)->toBe('desafio-original')
        ->and($challenge->track)->toBe('Full-Stack')
        ->and($challenge->difficulty)->toBe(ChallengeDifficulty::ADVANCED)
        ->and($challenge->allowed_languages)->toBe(['PHP', 'TypeScript'])
        ->and($challenge->invitation_deadline)->not->toBeNull()
        ->and($challenge->formula)->toBe('(arquitetura * 0.7) + (testes * 0.3)')
        ->and($challenge->criteria->pluck('key')->all())->toBe(['arquitetura', 'testes'])
        ->and($challenge->evaluators->pluck('id')->all())->toBe([$evaluatorA->id])
        ->and($challenge->briefing_original_name)->toBe('novo-edital.pdf');

    Storage::assertMissing($oldPath);
    Storage::assertExists((string) $challenge->briefing_path);
});

it('updates metadata and removes briefing on an open challenge while keeping criteria and formula locked', function (): void {
    Storage::fake();

    $admin = User::factory()->create(['role' => UserRole::ADMIN]);
    $briefingPath = UploadedFile::fake()->create('edital.pdf', 100, 'application/pdf')->store('challenges/briefings');

    $challenge = Challenge::create([
        'created_by' => $admin->id,
        'title' => 'Desafio Aberto',
        'slug' => 'desafio-aberto',
        'formula' => 'codigo',
        'evaluators_per_submission' => 1,
        'status' => ChallengeStatus::OPEN,
        'submission_format' => SubmissionFormat::BOTH,
        'briefing_path' => $briefingPath,
        'briefing_original_name' => 'edital.pdf',
    ]);

    $challenge->criteria()->create([
        'name' => 'Código',
        'key' => 'codigo',
        'min_score' => 0,
        'max_score' => 10,
        'sort_order' => 1,
    ]);

    $this->actingAs($admin)
        ->put(route('challenges.update', $challenge), [
            'title' => 'Desafio Aberto — Revisado',
            'submission_format' => SubmissionFormat::ARCHIVE->value,
            'evaluators_per_submission' => 2,
            'remove_briefing' => true,
            'formula' => 'outra_formula',
            'criteria' => [
                ['name' => 'Outro', 'key' => 'outro', 'min_score' => 0, 'max_score' => 5, 'sort_order' => 1],
            ],
            'amendment_reason' => 'Atualização dos metadados e remoção do anexo antigo.',
        ])
        ->assertSessionHasNoErrors()
        ->assertRedirect(route('challenges.show', $challenge));

    $challenge->refresh()->load('criteria');

    expect($challenge->title)->toBe('Desafio Aberto — Revisado')
        ->and($challenge->submission_format)->toBe(SubmissionFormat::ARCHIVE)
        ->and($challenge->hasBriefing())->toBeFalse()
        ->and($challenge->formula)->toBe('codigo')
        ->and($challenge->criteria->pluck('key')->all())->toBe(['codigo']);

    Storage::assertMissing($briefingPath);
});

it('blocks editing closed challenges and forbids non-admin users', function (): void {
    $admin = User::factory()->create(['role' => UserRole::ADMIN]);
    $candidate = User::factory()->create(['role' => UserRole::CANDIDATE]);

    $closed = Challenge::create([
        'created_by' => $admin->id,
        'title' => 'Desafio Encerrado',
        'slug' => 'desafio-encerrado',
        'formula' => 'codigo',
        'evaluators_per_submission' => 1,
        'status' => ChallengeStatus::CLOSED,
        'submission_format' => SubmissionFormat::BOTH,
    ]);

    $this->actingAs($admin)
        ->get(route('challenges.edit', $closed))
        ->assertRedirect(route('challenges.show', $closed))
        ->assertSessionHasErrors('status');

    $this->actingAs($admin)
        ->put(route('challenges.update', $closed), [
            'title' => 'Tentativa',
            'submission_format' => SubmissionFormat::BOTH->value,
            'evaluators_per_submission' => 1,
        ])
        ->assertForbidden();

    $this->actingAs($candidate)
        ->get(route('challenges.edit', $closed))
        ->assertForbidden();
});
