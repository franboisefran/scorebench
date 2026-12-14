<?php

declare(strict_types=1);

use App\Actions\Certificates\SubmissionCertificateAction;
use App\Models\Challenge;
use App\Models\EvaluationAssignment;
use App\Models\Submission;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

it('enforces download permissions and returns a valid PDF for closed challenges', function (): void {
    $admin = User::factory()->admin()->create();
    $candidate = User::factory()->candidate()->create(['name' => 'Ana Silva']);
    $otherCandidate = User::factory()->candidate()->create();
    $evaluator = User::factory()->evaluator()->create();

    $openChallenge = Challenge::factory()->open()->create();
    $openSubmission = Submission::factory()->create([
        'challenge_id' => $openChallenge->id,
        'candidate_id' => $candidate->id,
    ]);

    // Desafio ainda aberto -> bloqueia até dono e admin
    $this->actingAs($candidate)
        ->get(route('submissions.certificate', $openSubmission))
        ->assertForbidden();

    $this->actingAs($admin)
        ->get(route('submissions.certificate', $openSubmission))
        ->assertForbidden();

    $closedChallenge = Challenge::factory()->closed()->create([
        'title' => 'Desafio Back-end',
        'slug' => 'desafio-back-end',
    ]);

    $submission = Submission::factory()->create([
        'challenge_id' => $closedChallenge->id,
        'candidate_id' => $candidate->id,
        'title' => 'API de Agendamento',
    ]);

    EvaluationAssignment::factory()
        ->forSubmission($submission)
        ->completed(9.5)
        ->create(['evaluator_id' => $evaluator->id]);

    // Visitante não autenticado é redirecionado ao login
    auth()->logout();

    // Visitante não autenticado é redirecionado ao login
    $this->get(route('submissions.certificate', $submission))
        ->assertRedirect(route('login'));

    // Outro candidato e avaliador (mesmo alocado) não podem baixar
    $this->actingAs($otherCandidate)
        ->get(route('submissions.certificate', $submission))
        ->assertForbidden();

    $this->actingAs($evaluator)
        ->get(route('submissions.certificate', $submission))
        ->assertForbidden();

    // Candidato dono baixa o PDF válido
    $candidateResponse = $this->actingAs($candidate)
        ->get(route('submissions.certificate', $submission));

    $candidateResponse
        ->assertOk()
        ->assertHeader('content-type', 'application/pdf');

    expect($candidateResponse->headers->get('content-disposition'))
        ->toContain('certificado-desafio-back-end-ana-silva.pdf')
        ->and($candidateResponse->getContent())
        ->toStartWith('%PDF-');

    // Admin também pode baixar
    $this->actingAs($admin)
        ->get(route('submissions.certificate', $submission))
        ->assertOk()
        ->assertHeader('content-type', 'application/pdf');
});

it('exposes certificate_url on the ranking page only for authorized users', function (): void {
    $admin = User::factory()->admin()->create();
    $firstCandidate = User::factory()->candidate()->create();
    $secondCandidate = User::factory()->candidate()->create();

    $challenge = Challenge::factory()->closed()->create();

    $firstSubmission = Submission::factory()->create([
        'challenge_id' => $challenge->id,
        'candidate_id' => $firstCandidate->id,
    ]);
    $secondSubmission = Submission::factory()->create([
        'challenge_id' => $challenge->id,
        'candidate_id' => $secondCandidate->id,
    ]);

    EvaluationAssignment::factory()->forSubmission($firstSubmission)->completed(9.8)->create();
    EvaluationAssignment::factory()->forSubmission($secondSubmission)->completed(8.2)->create();

    // Candidato vê o link apenas na própria linha
    $this->actingAs($firstCandidate)
        ->get(route('challenges.ranking', $challenge))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('challenges/ranking')
            ->has('ranking', 2)
            ->where('ranking.0.submission_id', $firstSubmission->id)
            ->where('ranking.0.certificate_url', route('submissions.certificate', $firstSubmission))
            ->where('ranking.1.submission_id', $secondSubmission->id)
            ->where('ranking.1.certificate_url', null));

    // Admin vê o link em todas as linhas
    $this->actingAs($admin)
        ->get(route('challenges.ranking', $challenge))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('challenges/ranking')
            ->where('ranking.0.certificate_url', route('submissions.certificate', $firstSubmission))
            ->where('ranking.1.certificate_url', route('submissions.certificate', $secondSubmission)));
});

it('verifies authentic certificates publicly for both podium and participation tiers', function (): void {
    $challenge = Challenge::factory()->closed()->create([
        'title' => 'Maratona Full-Stack',
    ]);

    $scores = [9.8, 9.1, 8.4, 7.2];
    $submissions = [];

    foreach ($scores as $index => $score) {
        $submission = Submission::factory()->create([
            'challenge_id' => $challenge->id,
            'title' => 'Projeto '.($index + 1),
        ]);

        EvaluationAssignment::factory()
            ->forSubmission($submission)
            ->completed($score)
            ->create();

        $submissions[] = $submission;
    }

    $action = app(SubmissionCertificateAction::class);

    // Tela inicial pública (sem código)
    $this->get(route('certificates.verify'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('certificates/verify')
            ->where('status', 'idle')
            ->where('certificate', null));

    // 1º lugar (pódio) via query string — testando normalização de espaços e minúsculas
    $firstCode = $action->makeVerificationCode($submissions[0]);

    $this->get(route('certificates.verify', ['code' => '  '.strtolower($firstCode).'  ']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('certificates/verify')
            ->where('status', 'valid')
            ->where('certificate.verificationCode', $firstCode)
            ->where('certificate.submissionTitle', 'Projeto 1')
            ->where('certificate.position', 1)
            ->where('certificate.finalScore', '9,80')
            ->where('certificate.tier.is_podium', true)
            ->where('certificate.tier.badge_label', '1º LUGAR // OURO'));

    // 4º lugar (participação) via link direto /certificates/{code}
    $fourthCode = $action->makeVerificationCode($submissions[3]);

    $this->get(route('certificates.show', ['code' => $fourthCode]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('certificates/verify')
            ->where('status', 'valid')
            ->where('certificate.verificationCode', $fourthCode)
            ->where('certificate.position', 4)
            ->where('certificate.tier.is_podium', false)
            ->where('certificate.tier.badge_label', 'PARTICIPAÇÃO'));
});

it('rejects invalid, tampered, or non-closed challenge certificate codes', function (): void {
    $openChallenge = Challenge::factory()->evaluating()->create();
    $openSubmission = Submission::factory()->create([
        'challenge_id' => $openChallenge->id,
    ]);

    $action = app(SubmissionCertificateAction::class);
    $openCode = $action->makeVerificationCode($openSubmission);

    // Código de desafio que ainda não foi encerrado
    $this->get(route('certificates.show', ['code' => $openCode]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('certificates/verify')
            ->where('status', 'invalid')
            ->where('certificate', null));

    // Código adulterado (hash alterado)
    $closedChallenge = Challenge::factory()->closed()->create();
    $closedSubmission = Submission::factory()->create([
        'challenge_id' => $closedChallenge->id,
    ]);
    $validCode = $action->makeVerificationCode($closedSubmission);
    $tamperedCode = substr($validCode, 0, -4).'0000';

    $this->get(route('certificates.verify', ['code' => $tamperedCode]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('certificates/verify')
            ->where('status', 'invalid')
            ->where('certificate', null));

    // Formato completamente inválido
    $this->get(route('certificates.verify', ['code' => 'NAO-EXISTE']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('certificates/verify')
            ->where('status', 'invalid')
            ->where('certificate', null));
});
