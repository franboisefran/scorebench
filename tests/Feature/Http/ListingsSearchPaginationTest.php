<?php

declare(strict_types=1);

use App\Enums\AssignmentStatus;
use App\Enums\ChallengeStatus;
use App\Enums\UserRole;
use App\Models\Challenge;
use App\Models\EvaluationAssignment;
use App\Models\Submission;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

it('searches, filters, and paginates challenges while preserving global status counts', function (): void {
    $admin = User::factory()->admin()->create();
    $candidate = User::factory()->candidate()->create();

    Challenge::factory()->open()->count(13)->create([
        'title' => 'Desafio Padrão Backend',
        'track' => 'Backend',
        'blind_review' => false,
    ]);

    $target = Challenge::factory()->evaluating()->create([
        'title' => 'Desafio Arquitetura Blind',
        'track' => 'Sistemas Distribuídos',
        'blind_review' => true,
    ]);

    Challenge::factory()->create([
        'title' => 'Rascunho Interno Secreto',
        'status' => ChallengeStatus::DRAFT,
    ]);

    // Paginação padrão (12 por página)
    $this->actingAs($admin)
        ->get(route('challenges.index', ['page' => 2]))
        ->assertOk()
        ->assertInertia(fn (Assert $page): Assert => $page
            ->component('challenges/index')
            ->has('challenges.data', 3)
            ->where('challenges.meta.current_page', 2)
            ->where('challenges.meta.last_page', 2)
            ->where('challenges.meta.total', 15)
            ->where('statusCounts.all', 15)
            ->where('statusCounts.open', 13)
            ->where('statusCounts.evaluating', 1)
            ->where('statusCounts.draft', 1));

    // Busca case-insensitive + status + blind_review
    $this->actingAs($admin)
        ->get(route('challenges.index', [
            'search' => 'sistemas distribuídos',
            'status' => ChallengeStatus::EVALUATING->value,
            'blind' => '1',
        ]))
        ->assertOk()
        ->assertInertia(fn (Assert $page): Assert => $page
            ->has('challenges.data', 1)
            ->where('challenges.data.0.id', $target->id)
            ->where('filters.search', 'sistemas distribuídos')
            ->where('filters.status', ChallengeStatus::EVALUATING->value)
            ->where('filters.blind', true)
            ->where('statusCounts.all', 15));

    // Candidato não consegue forçar filtro de draft
    $this->actingAs($candidate)
        ->get(route('challenges.index', ['status' => ChallengeStatus::DRAFT->value]))
        ->assertOk()
        ->assertInertia(fn (Assert $page): Assert => $page
            ->where('filters.status', 'all')
            ->where('statusCounts.draft', 0)
            ->where('challenges.meta.total', 14));
});

it('filters and paginates evaluations without leaking candidate identity during active blind review', function (): void {
    $admin = User::factory()->admin()->create();
    $evaluator = User::factory()->evaluator()->create();
    $blindCandidate = User::factory()->candidate()->create(['name' => 'Zuleica Sigilosa']);
    $openCandidate = User::factory()->candidate()->create(['name' => 'Marcos Visivel']);

    $blindChallenge = Challenge::factory()->evaluating()->create([
        'title' => 'Desafio Cego Ativo',
        'blind_review' => true,
    ]);
    $openChallenge = Challenge::factory()->evaluating()->create([
        'title' => 'Desafio Aberto',
        'blind_review' => false,
    ]);

    $blindSubmission = Submission::factory()->create([
        'challenge_id' => $blindChallenge->id,
        'candidate_id' => $blindCandidate->id,
        'title' => 'Entrega Anonima Alpha',
    ]);
    $openSubmission = Submission::factory()->create([
        'challenge_id' => $openChallenge->id,
        'candidate_id' => $openCandidate->id,
        'title' => 'Entrega Aberta Beta',
    ]);

    $blindAssignment = EvaluationAssignment::factory()
        ->forSubmission($blindSubmission)
        ->create([
            'evaluator_id' => $evaluator->id,
            'status' => AssignmentStatus::PENDING,
        ]);

    $openAssignment = EvaluationAssignment::factory()
        ->forSubmission($openSubmission)
        ->create([
            'evaluator_id' => $evaluator->id,
            'status' => AssignmentStatus::COMPLETED,
            'computed_score' => 9.5,
            'completed_at' => now(),
        ]);

    // Avaliador buscando o nome real do candidato em desafio cego ativo NÃO pode encontrar
    $this->actingAs($evaluator)
        ->get(route('evaluations.index', ['search' => 'Zuleica']))
        ->assertOk()
        ->assertInertia(fn (Assert $page): Assert => $page
            ->has('assignments.data', 0)
            ->where('statusCounts.all', 2)
            ->where('statusCounts.pending', 1)
            ->where('statusCounts.completed', 1));

    // Avaliador buscando o título da submissão em desafio cego encontra normalmente (com candidato mascarado)
    $this->actingAs($evaluator)
        ->get(route('evaluations.index', ['search' => 'anonima alpha']))
        ->assertOk()
        ->assertInertia(fn (Assert $page): Assert => $page
            ->has('assignments.data', 1)
            ->where('assignments.data.0.id', $blindAssignment->id)
            ->where('assignments.data.0.is_blind', true)
            ->where('assignments.data.0.submission.candidate_name', $blindSubmission->maskedCandidateLabel()));

    // Avaliador buscando candidato em desafio NÃO cego + filtro de status funciona
    $this->actingAs($evaluator)
        ->get(route('evaluations.index', [
            'search' => 'Marcos',
            'status' => AssignmentStatus::COMPLETED->value,
        ]))
        ->assertOk()
        ->assertInertia(fn (Assert $page): Assert => $page
            ->has('assignments.data', 1)
            ->where('assignments.data.0.id', $openAssignment->id));

    // Admin continua podendo buscar pelo nome real mesmo em desafio cego
    $this->actingAs($admin)
        ->get(route('evaluations.index', ['search' => 'Zuleica']))
        ->assertOk()
        ->assertInertia(fn (Assert $page): Assert => $page
            ->has('assignments.data', 1)
            ->where('assignments.data.0.id', $blindAssignment->id));
});

it('searches, filters by role, and paginates users on the server', function (): void {
    $admin = User::factory()->admin()->create(['name' => 'Admin Principal', 'email' => 'admin@scorebench.test']);
    User::factory()->candidate()->count(11)->create();
    $targetEvaluator = User::factory()->evaluator()->create([
        'name' => 'Helena Especialista',
        'email' => 'helena.banca@scorebench.test',
    ]);

    // Paginação (10 por página, total = 13)
    $this->actingAs($admin)
        ->get(route('users.index', ['page' => 2]))
        ->assertOk()
        ->assertInertia(fn (Assert $page): Assert => $page
            ->component('users/index')
            ->has('users.data', 3)
            ->where('users.meta.current_page', 2)
            ->where('users.meta.last_page', 2)
            ->where('users.meta.total', 13)
            ->where('roleCounts.all', 13)
            ->where('roleCounts.admin', 1)
            ->where('roleCounts.evaluator', 1)
            ->where('roleCounts.candidate', 11));

    // Busca por e-mail + filtro de papel
    $this->actingAs($admin)
        ->get(route('users.index', [
            'search' => 'HELENA.BANCA',
            'role' => UserRole::EVALUATOR->value,
        ]))
        ->assertOk()
        ->assertInertia(fn (Assert $page): Assert => $page
            ->has('users.data', 1)
            ->where('users.data.0.id', $targetEvaluator->id)
            ->where('filters.search', 'HELENA.BANCA')
            ->where('filters.role', UserRole::EVALUATOR->value)
            ->where('roleCounts.all', 13));
});
