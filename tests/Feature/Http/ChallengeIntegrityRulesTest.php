<?php

declare(strict_types=1);

use App\Enums\ChallengeStatus;
use App\Enums\HomologationStatus;
use App\Models\Challenge;
use App\Models\Criterion;
use App\Models\EvaluationAssignment;
use App\Models\Submission;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

it('enforces submission homologation before allocation, excludes rejected entries, and generates homologation pdf', function (): void {
    $admin = User::factory()->admin()->create();
    $evaluator = User::factory()->evaluator()->create();
    $candidateA = User::factory()->candidate()->create();
    $candidateB = User::factory()->candidate()->create();
    $candidateC = User::factory()->candidate()->create();

    $challenge = Challenge::factory()->open()->create([
        'evaluators_per_submission' => 1,
    ]);
    $challenge->evaluators()->attach($evaluator->id);
    $challenge->enrolledCandidates()->attach($candidateA->id, ['enrolled_at' => now()]);

    // Submissão via HTTP nasce como pendente de homologação
    $this->actingAs($candidateA)
        ->post(route('challenges.submissions.store', $challenge), [
            'title' => 'Entrega A',
            'repository_url' => 'https://github.com/example/a',
        ])
        ->assertRedirect();

    $submissionA = Submission::where('candidate_id', $candidateA->id)->firstOrFail();
    $submissionB = Submission::factory()->pending()->for($challenge)->for($candidateB, 'candidate')->create(['title' => 'Entrega B']);
    $submissionC = Submission::factory()->pending()->for($challenge)->for($candidateC, 'candidate')->create(['title' => 'Entrega C']);

    expect($submissionA->homologation_status)->toBe(HomologationStatus::PENDING);

    // Enquanto houver submissão pendente, a alocação é bloqueada
    $this->actingAs($admin)
        ->post(route('challenges.allocate', $challenge))
        ->assertSessionHasErrors('allocation');

    // Indeferir sem justificativa é rejeitado
    $this->actingAs($admin)
        ->patch(route('challenges.submissions.homologation.update', [$challenge, $submissionB]), [
            'status' => HomologationStatus::REJECTED->value,
        ])
        ->assertSessionHasErrors('homologation');

    // Indeferir B com justificativa
    $this->actingAs($admin)
        ->patch(route('challenges.submissions.homologation.update', [$challenge, $submissionB]), [
            'status' => HomologationStatus::REJECTED->value,
            'notes' => 'Repositório privado inacessível',
        ])
        ->assertRedirect(route('challenges.show', $challenge));

    // Homologar todas as pendentes restantes (A e C)
    $this->actingAs($admin)
        ->post(route('challenges.homologation.approve-all', $challenge))
        ->assertRedirect(route('challenges.show', $challenge));

    expect($submissionA->fresh()->homologation_status)->toBe(HomologationStatus::APPROVED)
        ->and($submissionB->fresh()->homologation_status)->toBe(HomologationStatus::REJECTED)
        ->and($submissionC->fresh()->homologation_status)->toBe(HomologationStatus::APPROVED);

    // Agora a alocação funciona e cria atribuições APENAS para A e C (ignora a indeferida B)
    $this->actingAs($admin)
        ->post(route('challenges.allocate', $challenge))
        ->assertRedirect(route('challenges.show', $challenge));

    $allocatedSubmissionIds = $challenge->assignments()->pluck('submission_id')->all();

    expect($allocatedSubmissionIds)->toEqualCanonicalizing([$submissionA->id, $submissionC->id]);

    // PDF oficial de homologação para admin (e 403 para não-admin)
    $this->actingAs($candidateA)
        ->get(route('challenges.homologation.pdf', $challenge))
        ->assertForbidden();

    $pdfResponse = $this->actingAs($admin)
        ->get(route('challenges.homologation.pdf', $challenge))
        ->assertOk();

    expect(str_starts_with((string) $pdfResponse->getContent(), '%PDF'))->toBeTrue();

    // Após encerramento, submissão indeferida não gera certificado
    $challenge->update(['status' => ChallengeStatus::CLOSED, 'closed_at' => now()]);

    $this->actingAs($candidateB)
        ->get(route('submissions.certificate', $submissionB))
        ->assertForbidden();
});

it('allows admin to clone a challenge into a fresh draft keeping structure and rules', function (): void {
    $admin = User::factory()->admin()->create();
    $candidate = User::factory()->candidate()->create();

    $source = Challenge::factory()->closed()->create([
        'title' => 'Desafio Balteus Orionis',
        'formula' => '(arquitetura * 0.6) + (testes * 0.4)',
        'passing_score' => 7.5,
        'blind_review' => true,
        'divergence_threshold' => 2.0,
        'evaluators_per_submission' => 3,
    ]);

    Criterion::factory()->create([
        'challenge_id' => $source->id,
        'name' => 'Arquitetura',
        'key' => 'arquitetura',
        'min_score' => 0,
        'max_score' => 10,
        'sort_order' => 1,
    ]);

    Criterion::factory()->create([
        'challenge_id' => $source->id,
        'name' => 'Testes',
        'key' => 'testes',
        'min_score' => 0,
        'max_score' => 10,
        'sort_order' => 2,
    ]);

    $this->actingAs($candidate)
        ->post(route('challenges.clone', $source))
        ->assertForbidden();

    $response = $this->actingAs($admin)
        ->post(route('challenges.clone', $source));

    $clone = Challenge::query()->whereKeyNot($source->id)->firstOrFail();

    $response->assertRedirect(route('challenges.edit', $clone));

    expect($clone->status)->toBe(ChallengeStatus::DRAFT)
        ->and($clone->title)->toBe('Desafio Balteus Orionis (Cópia)')
        ->and($clone->formula)->toBe($source->formula)
        ->and($clone->passing_score)->toBe(7.5)
        ->and($clone->blind_review)->toBeTrue()
        ->and($clone->divergence_threshold)->toBe(2.0)
        ->and($clone->evaluators_per_submission)->toBe(3)
        ->and($clone->criteria()->count())->toBe(2)
        ->and($clone->evaluators()->count())->toBe(0);
});

it('computes passing score, flags divergence for admin, and exports ranking as pdf and safe csv', function (): void {
    $admin = User::factory()->admin()->create();
    $evalA = User::factory()->evaluator()->create();
    $evalB = User::factory()->evaluator()->create();
    $candidateTop = User::factory()->candidate()->create(['name' => '=CMD|calc']);
    $candidateLow = User::factory()->candidate()->create(['name' => 'Candidato Abaixo']);

    $challenge = Challenge::factory()->evaluating()->create([
        'formula' => 'code',
        'passing_score' => 7.0,
        'divergence_threshold' => 3.0,
        'evaluators_per_submission' => 2,
    ]);

    $criterion = Criterion::factory()->create([
        'challenge_id' => $challenge->id,
        'name' => 'Código',
        'key' => 'code',
        'min_score' => 0,
        'max_score' => 10,
        'sort_order' => 1,
    ]);

    $challenge->evaluators()->attach([$evalA->id, $evalB->id]);

    $subTop = Submission::factory()->for($challenge)->for($candidateTop, 'candidate')->create(['title' => '+Projeto Lider']);
    $subLow = Submission::factory()->for($challenge)->for($candidateLow, 'candidate')->create(['title' => 'Projeto Baixo']);

    // SubTop: notas 10.0 e 6.0 -> média 8.0 (aprovado), amplitude 4.0 (>= 3.0 -> divergência!)
    $a1 = EvaluationAssignment::factory()->forSubmission($subTop)->completed(10.0)->create(['evaluator_id' => $evalA->id]);
    $a1->scores()->create(['criterion_id' => $criterion->id, 'score' => 10.0]);

    $a2 = EvaluationAssignment::factory()->forSubmission($subTop)->completed(6.0)->create(['evaluator_id' => $evalB->id]);
    $a2->scores()->create(['criterion_id' => $criterion->id, 'score' => 6.0]);

    // SubLow: notas 5.0 e 6.0 -> média 5.5 (não classificado), amplitude 1.0 (sem divergência)
    $b1 = EvaluationAssignment::factory()->forSubmission($subLow)->completed(5.0)->create(['evaluator_id' => $evalA->id]);
    $b1->scores()->create(['criterion_id' => $criterion->id, 'score' => 5.0]);

    $b2 = EvaluationAssignment::factory()->forSubmission($subLow)->completed(6.0)->create(['evaluator_id' => $evalB->id]);
    $b2->scores()->create(['criterion_id' => $criterion->id, 'score' => 6.0]);

    // Admin vê nota de corte e divergência
    $this->actingAs($admin)
        ->get(route('challenges.ranking', $challenge))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('challenges/ranking')
            ->where('challenge.show_divergence', true)
            ->where('ranking.0.passed', true)
            ->where('ranking.0.has_divergence', true)
            ->where('ranking.0.score_spread', 4)
            ->where('ranking.1.passed', false)
            ->where('ranking.1.has_divergence', false));

    // Avaliador NÃO vê coluna de divergência
    $this->actingAs($evalA)
        ->get(route('challenges.ranking', $challenge))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('challenges/ranking')
            ->where('challenge.show_divergence', false)
            ->where('ranking.0.has_divergence', false)
            ->where('ranking.0.score_spread', null));

    // Exportação PDF funciona para quem tem acesso ao ranking
    $pdfResponse = $this->actingAs($admin)
        ->get(route('challenges.ranking.pdf', $challenge))
        ->assertOk();

    expect(str_starts_with((string) $pdfResponse->getContent(), '%PDF'))->toBeTrue();

    // Exportação CSV restrita ao admin e sanitiza fórmulas perigosas
    $this->actingAs($evalA)
        ->get(route('challenges.ranking.csv', $challenge))
        ->assertForbidden();

    $csvResponse = $this->actingAs($admin)
        ->get(route('challenges.ranking.csv', $challenge))
        ->assertOk()
        ->assertHeader('X-Content-Type-Options', 'nosniff');

    $csvContent = $csvResponse->streamedContent();

    expect($csvContent)->toContain("'+Projeto Lider")
        ->and($csvContent)->toContain("'=CMD|calc")
        ->and($csvContent)->toContain('Aprovado')
        ->and($csvContent)->toContain('Não classificado');
});

it('masks candidate identity during blind review for evaluators and reveals after closing', function (): void {
    $admin = User::factory()->admin()->create();
    $evaluator = User::factory()->evaluator()->create();
    $candidate = User::factory()->candidate()->create([
        'name' => 'Identidade Secreta',
        'email' => 'secreta@scorebench.test',
    ]);

    $challenge = Challenge::factory()->evaluating()->create([
        'formula' => 'code',
        'blind_review' => true,
        'evaluators_per_submission' => 1,
    ]);
    $challenge->evaluators()->attach($evaluator->id);

    $submission = Submission::factory()->for($challenge)->for($candidate, 'candidate')->create([
        'repository_url' => 'https://github.com/identidade-secreta/solucao',
        'archive_path' => 'submissions/archives/blind-entry.zip',
        'archive_original_name' => 'identidade-secreta-solucao.zip',
        'archive_size' => 2048,
    ]);
    $assignment = EvaluationAssignment::factory()->forSubmission($submission)->create(['evaluator_id' => $evaluator->id]);
    $masked = $submission->maskedCandidateLabel();
    $maskedArchiveName = sprintf('submissao-%d.zip', $submission->id);

    // Enquanto em avaliação: avaliador vê nome, arquivo e repositório mascarados em todas as telas
    $this->actingAs($evaluator)
        ->get(route('evaluations.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('assignments.data.0.is_blind', true)
            ->where('assignments.data.0.submission.candidate_name', $masked));

    $this->actingAs($evaluator)
        ->get(route('evaluations.show', $assignment))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('challenge.is_blind', true)
            ->where('submission.candidate_name', $masked)
            ->where('submission.archive.name', $maskedArchiveName)
            ->where('submission.repository_url', null));

    $this->actingAs($evaluator)
        ->get(route('submissions.show', $submission))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('submission.is_blind', true)
            ->where('submission.candidate.name', $masked)
            ->where('submission.candidate.email', null)
            ->where('submission.archive.name', $maskedArchiveName)
            ->where('submission.repository_url', null));

    $this->actingAs($evaluator)
        ->get(route('challenges.ranking', $challenge))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('challenge.is_blind', true)
            ->where('ranking.0.candidate_name', $masked)
            ->where('ranking.0.repository_url', null));

    // Admin sempre vê os dados reais
    $this->actingAs($admin)
        ->get(route('evaluations.show', $assignment))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('challenge.is_blind', false)
            ->where('submission.candidate_name', 'Identidade Secreta')
            ->where('submission.archive.name', 'identidade-secreta-solucao.zip')
            ->where('submission.repository_url', 'https://github.com/identidade-secreta/solucao'));

    $this->actingAs($admin)
        ->get(route('submissions.show', $submission))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('submission.is_blind', false)
            ->where('submission.candidate.name', 'Identidade Secreta')
            ->where('submission.candidate.email', 'secreta@scorebench.test')
            ->where('submission.archive.name', 'identidade-secreta-solucao.zip')
            ->where('submission.repository_url', 'https://github.com/identidade-secreta/solucao'));

    // Após encerramento do desafio, a identidade e os metadados são revelados para o avaliador
    $challenge->update(['status' => ChallengeStatus::CLOSED, 'closed_at' => now()]);

    $this->actingAs($evaluator)
        ->get(route('evaluations.show', $assignment))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('challenge.is_blind', false)
            ->where('submission.candidate_name', 'Identidade Secreta')
            ->where('submission.archive.name', 'identidade-secreta-solucao.zip')
            ->where('submission.repository_url', 'https://github.com/identidade-secreta/solucao'));

    $this->actingAs($evaluator)
        ->get(route('challenges.ranking', $challenge))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('challenge.is_blind', false)
            ->where('ranking.0.candidate_name', 'Identidade Secreta')
            ->where('ranking.0.repository_url', 'https://github.com/identidade-secreta/solucao'));
});
