<?php

declare(strict_types=1);

use App\Enums\AssignmentStatus;
use App\Enums\ChallengeAuditCategory;
use App\Enums\ChallengeAuditEvent;
use App\Enums\ChallengeStatus;
use App\Enums\HomologationAppealStatus;
use App\Enums\HomologationStatus;
use App\Models\Challenge;
use App\Models\ChallengeAuditLog;
use App\Models\Criterion;
use App\Models\EvaluationAssignment;
use App\Models\EvaluationScore;
use App\Models\Submission;
use App\Models\User;
use App\Support\CsvExporter;
use Illuminate\Support\Carbon;

it('sanitizes formula-like CSV cells and formats Brazilian timestamps', function (): void {
    expect(CsvExporter::sanitizeCell('=CMD("calc")'))->toBe("'=CMD(\"calc\")");
    expect(CsvExporter::sanitizeCell('+1+1'))->toBe("'+1+1");
    expect(CsvExporter::sanitizeCell('-2+3'))->toBe("'-2+3");
    expect(CsvExporter::sanitizeCell('@SUM(A1:A2)'))->toBe("'@SUM(A1:A2)");
    expect(CsvExporter::sanitizeCell('  =HYPERLINK("http://x")'))->toBe("'  =HYPERLINK(\"http://x\")");
    expect(CsvExporter::sanitizeCell('Texto normal'))->toBe('Texto normal');
    expect(CsvExporter::sanitizeCell(null))->toBe('');

    expect(CsvExporter::formatDateTime(Carbon::create(2026, 12, 29, 21, 30, 5, 'UTC')))
        ->toBe('29/12/2026 18:30:05');
    expect(CsvExporter::formatDateTime(null))->toBe('');
});

it('restricts operational CSV exports to admins', function (): void {
    $admin = User::factory()->admin()->create();
    $evaluator = User::factory()->evaluator()->create();
    $candidate = User::factory()->candidate()->create();

    $challenge = Challenge::factory()->open()->create(['created_by' => $admin->id]);
    $challenge->evaluators()->attach($evaluator->id);

    $endpoints = [
        "/challenges/{$challenge->slug}/exports/enrollments",
        "/challenges/{$challenge->slug}/exports/submissions",
        "/challenges/{$challenge->slug}/exports/evaluations",
        "/challenges/{$challenge->slug}/exports/audit",
    ];

    foreach ($endpoints as $endpoint) {
        $this->actingAs($candidate)->get($endpoint)->assertForbidden();
        $this->actingAs($evaluator)->get($endpoint)->assertForbidden();
        $this->actingAs($admin)
            ->get($endpoint)
            ->assertOk()
            ->assertHeader('X-Content-Type-Options', 'nosniff');
    }
});

it('exports enrolled candidates CSV with submission status and formula sanitization', function (): void {
    $admin = User::factory()->admin()->create();
    $challenge = Challenge::factory()->open()->create(['created_by' => $admin->id]);

    $submittedCandidate = User::factory()->candidate()->create([
        'name' => '=HYPERLINK("evil")',
        'email' => 'enviou@scorebench.test',
    ]);
    $pendingCandidate = User::factory()->candidate()->create([
        'name' => 'Maria Pendente',
        'email' => 'pendente@scorebench.test',
    ]);

    $challenge->enrolledCandidates()->attach([
        $submittedCandidate->id => ['enrolled_at' => Carbon::create(2026, 12, 27, 14, 15, 0, 'America/Sao_Paulo')->utc()],
        $pendingCandidate->id => ['enrolled_at' => Carbon::create(2026, 12, 28, 9, 0, 0, 'America/Sao_Paulo')->utc()],
    ]);

    Submission::factory()->create([
        'challenge_id' => $challenge->id,
        'candidate_id' => $submittedCandidate->id,
        'title' => '+Entrega Aprovada',
        'homologation_status' => HomologationStatus::APPROVED,
    ]);

    $response = $this->actingAs($admin)
        ->get("/challenges/{$challenge->slug}/exports/enrollments")
        ->assertOk();

    $content = $response->streamedContent();

    expect(str_starts_with($content, "\xEF\xBB\xBF"))->toBeTrue();
    expect($content)->toContain('Submissão;Homologação');
    expect($content)->toContain('27/12/2026 14:15:00');
    expect($content)->toContain("'=HYPERLINK(\"\"evil\"\")");
    expect($content)->toContain("'+Entrega Aprovada");
    expect($content)->toContain('enviou@scorebench.test');
    expect($content)->toContain('Enviada');
    expect($content)->toContain('Maria Pendente');
    expect($content)->toContain('Pendente');
});

it('exports submissions CSV with homologation and appeal information', function (): void {
    $admin = User::factory()->admin()->create(['name' => 'Coordenador Chefe']);
    $candidate = User::factory()->candidate()->create(['name' => 'Carlos Dev']);
    $challenge = Challenge::factory()->open()->create(['created_by' => $admin->id]);

    Submission::factory()->create([
        'challenge_id' => $challenge->id,
        'candidate_id' => $candidate->id,
        'title' => 'API de Pagamentos',
        'tech_stack' => 'Laravel 13 + PostgreSQL',
        'submitted_at' => Carbon::create(2026, 12, 29, 18, 30, 0, 'America/Sao_Paulo')->utc(),
        'homologation_status' => HomologationStatus::REJECTED,
        'homologated_at' => Carbon::create(2026, 12, 29, 19, 45, 10, 'America/Sao_Paulo')->utc(),
        'homologated_by' => $admin->id,
        'homologation_notes' => 'Arquivo incompleto',
        'homologation_appeal_status' => HomologationAppealStatus::PENDING,
        'homologation_appeal_reason' => 'Enviei pacote corrigido',
    ]);

    $response = $this->actingAs($admin)
        ->get("/challenges/{$challenge->slug}/exports/submissions")
        ->assertOk();

    $content = $response->streamedContent();

    expect($content)->toContain('"Observações homologação";"Status recurso"');
    expect($content)->toContain('Decisão recurso');
    expect($content)->toContain('29/12/2026 18:30:00');
    expect($content)->toContain('29/12/2026 19:45:10');
    expect($content)->toContain('API de Pagamentos');
    expect($content)->toContain('Carlos Dev');
    expect($content)->toContain('Indeferida');
    expect($content)->toContain('Coordenador Chefe');
    expect($content)->toContain('Arquivo incompleto');
    expect($content)->toContain('Em análise');
    expect($content)->toContain('Enviei pacote corrigido');
});

it('exports evaluation matrix respecting blind review while active and revealing identities once closed', function (): void {
    $admin = User::factory()->admin()->create();
    $evaluatorA = User::factory()->evaluator()->create(['name' => 'Banca Um']);
    $evaluatorB = User::factory()->evaluator()->create(['name' => 'Banca Dois']);
    $candidate = User::factory()->candidate()->create([
        'name' => 'Identidade Secreta',
        'email' => 'secreta@scorebench.test',
    ]);

    $challenge = Challenge::factory()->evaluating()->create([
        'created_by' => $admin->id,
        'blind_review' => true,
        'divergence_threshold' => 2.0,
    ]);

    $criterion = Criterion::create([
        'challenge_id' => $challenge->id,
        'name' => 'Arquitetura',
        'key' => 'arquitetura',
        'min_score' => 0,
        'max_score' => 10,
        'sort_order' => 1,
    ]);

    $submission = Submission::factory()->create([
        'challenge_id' => $challenge->id,
        'candidate_id' => $candidate->id,
        'title' => 'Projeto Blind',
        'homologation_status' => HomologationStatus::APPROVED,
    ]);

    $assignmentA = EvaluationAssignment::create([
        'challenge_id' => $challenge->id,
        'submission_id' => $submission->id,
        'evaluator_id' => $evaluatorA->id,
        'status' => AssignmentStatus::COMPLETED,
        'computed_score' => 9.0,
        'feedback' => 'Excelente estrutura',
        'completed_at' => Carbon::create(2026, 12, 29, 20, 0, 0, 'America/Sao_Paulo')->utc(),
    ]);
    EvaluationScore::create([
        'assignment_id' => $assignmentA->id,
        'criterion_id' => $criterion->id,
        'score' => 9.0,
    ]);

    $assignmentB = EvaluationAssignment::create([
        'challenge_id' => $challenge->id,
        'submission_id' => $submission->id,
        'evaluator_id' => $evaluatorB->id,
        'status' => AssignmentStatus::COMPLETED,
        'computed_score' => 6.0,
        'feedback' => 'Faltaram testes',
        'completed_at' => Carbon::create(2026, 12, 29, 20, 15, 0, 'America/Sao_Paulo')->utc(),
    ]);
    EvaluationScore::create([
        'assignment_id' => $assignmentB->id,
        'criterion_id' => $criterion->id,
        'score' => 6.0,
    ]);

    // Enquanto EVALUATING com blind_review: identidade oculta e divergência sinalizada (spread 3,00 >= 2,0)
    $activeCsv = $this->actingAs($admin)
        ->get("/challenges/{$challenge->slug}/exports/evaluations")
        ->assertOk()
        ->streamedContent();

    expect($activeCsv)->toContain('Status avaliação');
    expect($activeCsv)->toContain('Divergência');
    expect($activeCsv)->not->toContain('Identidade Secreta');
    expect($activeCsv)->not->toContain('secreta@scorebench.test');
    expect($activeCsv)->toContain('Oculto (Blind Review)');
    expect($activeCsv)->toContain('Banca Um');
    expect($activeCsv)->toContain('Concluída');
    expect($activeCsv)->toContain('9,00;9,0000;3,00;Sim');
    expect($activeCsv)->toContain('29/12/2026 20:00:00');

    // Após CLOSED: identidade revelada
    $challenge->update(['status' => ChallengeStatus::CLOSED, 'closed_at' => now()]);

    $closedCsv = $this->actingAs($admin)
        ->get("/challenges/{$challenge->slug}/exports/evaluations")
        ->assertOk()
        ->streamedContent();

    expect($closedCsv)->toContain('Identidade Secreta');
    expect($closedCsv)->toContain('secreta@scorebench.test');
});

it('exports audit timeline CSV respecting active category, actor, and search filters', function (): void {
    $admin = User::factory()->admin()->create(['name' => 'Admin Auditor']);
    $challenge = Challenge::factory()->open()->create(['created_by' => $admin->id]);

    ChallengeAuditLog::create([
        'challenge_id' => $challenge->id,
        'actor_id' => $admin->id,
        'actor_label' => $admin->name,
        'category' => ChallengeAuditCategory::GOVERNANCE,
        'event' => ChallengeAuditEvent::AMENDMENT_PUBLISHED,
        'summary' => 'Retificação #1 publicada.',
        'metadata' => ['reason' => 'Ajuste de cronograma'],
    ]);

    ChallengeAuditLog::create([
        'challenge_id' => $challenge->id,
        'actor_id' => null,
        'actor_label' => 'Scheduler automático',
        'category' => ChallengeAuditCategory::BOARD,
        'event' => ChallengeAuditEvent::INVITATION_EXPIRED,
        'summary' => 'Convite expirado automaticamente.',
    ]);

    $filteredCsv = $this->actingAs($admin)
        ->get("/challenges/{$challenge->slug}/exports/audit?category=governance&actor={$admin->id}&q=Retifica")
        ->assertOk()
        ->streamedContent();

    expect($filteredCsv)->toContain('Responsável;Perfil;Resumo');
    expect($filteredCsv)->toContain('Retificação #1 publicada.');
    expect($filteredCsv)->toContain('Ajuste de cronograma');
    expect($filteredCsv)->not->toContain('Convite expirado automaticamente.');

    $systemCsv = $this->actingAs($admin)
        ->get("/challenges/{$challenge->slug}/exports/audit?actor=system")
        ->assertOk()
        ->streamedContent();

    expect($systemCsv)->toContain('Scheduler automático');
    expect($systemCsv)->toContain('Convite expirado automaticamente.');
    expect($systemCsv)->not->toContain('Retificação #1 publicada.');
});
