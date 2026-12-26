<?php

declare(strict_types=1);

use App\Enums\AssignmentStatus;
use App\Enums\ChallengeStatus;
use App\Enums\HomologationAppealStatus;
use App\Enums\HomologationEventAction;
use App\Enums\HomologationRejectionMode;
use App\Enums\HomologationStatus;
use App\Enums\SubmissionFormat;
use App\Models\Challenge;
use App\Models\EvaluationAssignment;
use App\Models\Submission;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

it('supports the 3 rejection modes, blocks allocation during pending appeal, and resolves appeals with audit trail', function (): void {
    $admin = User::factory()->admin()->create();
    $evaluatorA = User::factory()->evaluator()->create();
    $evaluatorB = User::factory()->evaluator()->create();
    $candidateA = User::factory()->candidate()->create();
    $candidateB = User::factory()->candidate()->create();

    $challenge = Challenge::factory()->open()->create([
        'evaluators_per_submission' => 2,
        'submission_format' => SubmissionFormat::BOTH,
    ]);
    $challenge->evaluators()->attach([$evaluatorA->id, $evaluatorB->id]);

    $submissionA = Submission::factory()->create([
        'challenge_id' => $challenge->id,
        'candidate_id' => $candidateA->id,
        'homologation_status' => HomologationStatus::PENDING,
        'repository_url' => 'https://github.com/example/privado',
    ]);

    $submissionB = Submission::factory()->create([
        'challenge_id' => $challenge->id,
        'candidate_id' => $candidateB->id,
        'homologation_status' => HomologationStatus::PENDING,
        'repository_url' => 'https://github.com/example/invalido',
    ]);

    // 1. Indeferir A com direito a recurso (entrega congelada)
    $this->actingAs($admin)
        ->patch(route('challenges.submissions.homologation.update', [$challenge, $submissionA]), [
            'status' => HomologationStatus::REJECTED->value,
            'rejection_mode' => HomologationRejectionMode::WITH_APPEAL->value,
            'notes' => 'Repositório está privado',
        ])
        ->assertRedirect(route('challenges.show', $challenge));

    $submissionA->refresh();
    expect($submissionA->homologation_status)->toBe(HomologationStatus::REJECTED)
        ->and($submissionA->homologation_appeal_allowed)->toBeTrue()
        ->and($submissionA->homologation_allow_resubmission)->toBeFalse()
        ->and($submissionA->homologation_appeal_deadline)->not->toBeNull();

    // 2. Indeferir B definitivamente (sem recurso)
    $this->actingAs($admin)
        ->patch(route('challenges.submissions.homologation.update', [$challenge, $submissionB]), [
            'status' => HomologationStatus::REJECTED->value,
            'rejection_mode' => HomologationRejectionMode::DEFINITIVE->value,
            'notes' => 'Entrega fora do escopo do edital',
        ])
        ->assertRedirect(route('challenges.show', $challenge));

    $submissionB->refresh();
    expect($submissionB->homologation_appeal_allowed)->toBeFalse()
        ->and($submissionB->isDefinitivelyRejected())->toBeTrue();

    // Nem o admin consegue reverter um indeferimento definitivo
    $this->actingAs($admin)
        ->patch(route('challenges.submissions.homologation.update', [$challenge, $submissionB]), [
            'status' => HomologationStatus::APPROVED->value,
            'notes' => 'Tentativa de reverter decisão definitiva',
            'is_reversion' => true,
        ])
        ->assertSessionHasErrors('homologation');

    // Candidato B tenta recorrer -> bloqueado
    $this->actingAs($candidateB)
        ->post(route('submissions.appeal.store', $submissionB), [
            'reason' => 'Gostaria de recorrer do indeferimento definitivo',
        ])
        ->assertSessionHasErrors('appeal');

    // Outro candidato tenta recorrer pela submissão de A -> 403
    $this->actingAs($candidateB)
        ->post(route('submissions.appeal.store', $submissionA), [
            'reason' => 'Tentativa indevida de outro candidato',
        ])
        ->assertForbidden();

    // 3. Candidato A interpõe recurso (entrega congelada — eventual repo enviado é ignorado)
    $this->actingAs($candidateA)
        ->post(route('submissions.appeal.store', $submissionA), [
            'reason' => 'Tornei o repositório público para nova conferência da coordenação.',
            'repository_url' => 'https://github.com/example/tentativa-troca',
        ])
        ->assertRedirect();

    $submissionA->refresh();
    expect($submissionA->appealStatus())->toBe(HomologationAppealStatus::PENDING)
        ->and($submissionA->repository_url)->toBe('https://github.com/example/privado');

    // Segundo recurso da mesma submissão é bloqueado
    $this->actingAs($candidateA)
        ->post(route('submissions.appeal.store', $submissionA), [
            'reason' => 'Tentando enviar um segundo recurso',
        ])
        ->assertSessionHasErrors('appeal');

    // 4. Alocação fica bloqueada enquanto houver recurso pendente
    $this->actingAs($admin)
        ->post(route('challenges.allocate', $challenge))
        ->assertSessionHasErrors('allocation');

    // 5. Admin defere o recurso -> submissão A vira homologada e libera alocação
    $this->actingAs($admin)
        ->post(route('challenges.submissions.appeal.resolve', [$challenge, $submissionA]), [
            'decision' => 'grant',
            'notes' => 'Acesso ao repositório confirmado.',
        ])
        ->assertRedirect(route('challenges.show', $challenge));

    $submissionA->refresh();
    expect($submissionA->homologation_status)->toBe(HomologationStatus::APPROVED)
        ->and($submissionA->appealStatus())->toBe(HomologationAppealStatus::GRANTED)
        ->and($submissionA->homologationEvents()->pluck('action')->all())->toBe([
            HomologationEventAction::REJECTED_WITH_APPEAL,
            HomologationEventAction::APPEAL_SUBMITTED,
            HomologationEventAction::APPEAL_GRANTED,
        ]);

    $this->actingAs($admin)
        ->post(route('challenges.allocate', $challenge))
        ->assertRedirect(route('challenges.show', $challenge));

    expect($challenge->fresh()->status)->toBe(ChallengeStatus::EVALUATING)
        ->and($submissionA->assignments()->count())->toBe(2)
        ->and($submissionB->assignments()->count())->toBe(0);
});

it('allows candidate to update delivery artifacts when rejection authorizes resubmission and enforces appeal deadline', function (): void {
    Storage::fake();

    $admin = User::factory()->admin()->create();
    $candidate = User::factory()->candidate()->create();
    $lateCandidate = User::factory()->candidate()->create();

    $challenge = Challenge::factory()->open()->create([
        'submission_format' => SubmissionFormat::BOTH,
    ]);

    $submission = Submission::factory()->create([
        'challenge_id' => $challenge->id,
        'candidate_id' => $candidate->id,
        'homologation_status' => HomologationStatus::PENDING,
        'repository_url' => 'https://github.com/example/url-errada',
    ]);

    $lateSubmission = Submission::factory()->create([
        'challenge_id' => $challenge->id,
        'candidate_id' => $lateCandidate->id,
        'homologation_status' => HomologationStatus::PENDING,
    ]);

    // Indeferir com autorização de ajuste
    $this->actingAs($admin)
        ->patch(route('challenges.submissions.homologation.update', [$challenge, $submission]), [
            'status' => HomologationStatus::REJECTED->value,
            'rejection_mode' => HomologationRejectionMode::WITH_RESUBMISSION->value,
            'notes' => 'Link quebrado e zip corrompido',
        ])
        ->assertRedirect();

    $newZip = UploadedFile::fake()->create('entrega-corrigida.zip', 120, 'application/zip');

    $this->actingAs($candidate)
        ->post(route('submissions.appeal.store', $submission), [
            'reason' => 'Corrigi a URL do repositório e reenviei o pacote zip íntegro.',
            'repository_url' => 'https://github.com/example/url-corrigida',
            'archive' => $newZip,
        ])
        ->assertRedirect();

    $submission->refresh();
    expect($submission->repository_url)->toBe('https://github.com/example/url-corrigida')
        ->and($submission->archive_original_name)->toBe('entrega-corrigida.zip')
        ->and($submission->appealStatus())->toBe(HomologationAppealStatus::PENDING);

    $appealEvent = $submission->homologationEvents()->where('action', HomologationEventAction::APPEAL_SUBMITTED)->firstOrFail();
    expect($appealEvent->metadata)->toHaveKey('resubmission_changes');

    // Indeferir recurso exige justificativa e torna o indeferimento definitivo
    $this->actingAs($admin)
        ->post(route('challenges.submissions.appeal.resolve', [$challenge, $submission]), [
            'decision' => 'deny',
        ])
        ->assertSessionHasErrors('homologation');

    $this->actingAs($admin)
        ->post(route('challenges.submissions.appeal.resolve', [$challenge, $submission]), [
            'decision' => 'deny',
            'notes' => 'Arquivo continua sem código-fonte executável.',
        ])
        ->assertRedirect();

    expect($submission->fresh()->appealStatus())->toBe(HomologationAppealStatus::DENIED)
        ->and($submission->fresh()->isDefinitivelyRejected())->toBeTrue();

    // Prazo expirado bloqueia recurso
    $this->actingAs($admin)
        ->patch(route('challenges.submissions.homologation.update', [$challenge, $lateSubmission]), [
            'status' => HomologationStatus::REJECTED->value,
            'rejection_mode' => HomologationRejectionMode::WITH_APPEAL->value,
            'notes' => 'Faltou documentação',
        ])
        ->assertRedirect();

    $this->travel(49)->hours();

    $this->actingAs($lateCandidate)
        ->post(route('submissions.appeal.store', $lateSubmission), [
            'reason' => 'Enviando recurso após o encerramento da janela de 48 horas.',
        ])
        ->assertSessionHasErrors('appeal');
});

it('blocks modifying approved submissions, requires notes when reverting non-definitive rejection, and hides appeal history in blind review', function (): void {
    $admin = User::factory()->admin()->create();
    $evaluator = User::factory()->evaluator()->create();
    $candidate = User::factory()->candidate()->create();

    $challenge = Challenge::factory()->open()->create([
        'blind_review' => true,
        'evaluators_per_submission' => 1,
    ]);
    $challenge->evaluators()->attach($evaluator->id);

    $submission = Submission::factory()->create([
        'challenge_id' => $challenge->id,
        'candidate_id' => $candidate->id,
        'homologation_status' => HomologationStatus::PENDING,
    ]);

    // 1. Indefere com direito a recurso (não definitivo)
    $this->actingAs($admin)
        ->patch(route('challenges.submissions.homologation.update', [$challenge, $submission]), [
            'status' => HomologationStatus::REJECTED->value,
            'rejection_mode' => HomologationRejectionMode::WITH_APPEAL->value,
            'notes' => 'Identificada inconsistência na revisão inicial.',
        ])
        ->assertRedirect();

    // 2. Reversão sem justificativa é bloqueada
    $this->actingAs($admin)
        ->patch(route('challenges.submissions.homologation.update', [$challenge, $submission]), [
            'status' => HomologationStatus::APPROVED->value,
            'is_reversion' => true,
        ])
        ->assertSessionHasErrors('homologation');

    // 3. Reversão de indeferimento não definitivo para homologada com justificativa funciona e grava auditoria
    $this->actingAs($admin)
        ->patch(route('challenges.submissions.homologation.update', [$challenge, $submission]), [
            'status' => HomologationStatus::APPROVED->value,
            'notes' => 'Inconsistência esclarecida pela coordenação.',
            'is_reversion' => true,
        ])
        ->assertRedirect();

    expect($submission->fresh()->homologation_status)->toBe(HomologationStatus::APPROVED)
        ->and($submission->homologationEvents()->pluck('action')->all())->toBe([
            HomologationEventAction::REJECTED_WITH_APPEAL,
            HomologationEventAction::REVERTED_TO_APPROVED,
        ]);

    EvaluationAssignment::factory()->forSubmission($submission)->create([
        'evaluator_id' => $evaluator->id,
        'status' => AssignmentStatus::PENDING,
    ]);

    // 4. Depois de homologada, nenhuma alteração de status é permitida e as alocações permanecem intactas
    $this->actingAs($admin)
        ->patch(route('challenges.submissions.homologation.update', [$challenge, $submission]), [
            'status' => HomologationStatus::REJECTED->value,
            'rejection_mode' => HomologationRejectionMode::WITH_APPEAL->value,
            'notes' => 'Tentativa de reverter submissão já homologada.',
            'is_reversion' => true,
        ])
        ->assertSessionHasErrors('homologation');

    expect($submission->fresh()->homologation_status)->toBe(HomologationStatus::APPROVED)
        ->and($submission->assignments()->count())->toBe(1);

    // 5. Avaliador em blind review não enxerga histórico de homologação nem notas
    $this->actingAs($evaluator)
        ->get(route('submissions.show', $submission))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('submission.is_blind', true)
            ->where('submission.homologation_notes', null)
            ->where('submission.homologation_events', []));
});
