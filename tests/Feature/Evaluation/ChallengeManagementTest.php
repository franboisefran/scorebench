<?php

declare(strict_types=1);

use App\Actions\Challenges\CreateChallengeAction;
use App\Actions\Challenges\SubmitChallengeEntryAction;
use App\Domain\Evaluation\Data\CriterionInput;
use App\Domain\Evaluation\Exceptions\ChallengeException;
use App\Domain\Evaluation\Exceptions\InvalidFormulaException;
use App\Enums\ChallengeStatus;
use App\Mail\EvaluatorInvitationMail;
use App\Models\Challenge;
use App\Models\User;
use Illuminate\Support\Facades\Mail;

it('creates a draft challenge with criteria, validated formula, unique slug and evaluator invitations', function (): void {
    Mail::fake();

    $admin = User::factory()->admin()->create();
    $evaluators = User::factory()->evaluator()->count(2)->create();

    $createChallenge = app(CreateChallengeAction::class);

    $first = $createChallenge->execute(
        creator: $admin,
        title: 'Desafio Backend Laravel',
        formula: '(architecture * 0.6) + (tests * 0.4)',
        criteria: [
            new CriterionInput(name: 'Arquitetura', key: 'architecture', minScore: 0, maxScore: 10, sortOrder: 1),
            new CriterionInput(name: 'Testes', key: 'tests', minScore: 0, maxScore: 10, sortOrder: 2),
        ],
        description: 'Construir uma API com cálculo de ranking',
        evaluatorsPerSubmission: 2,
        evaluatorIds: $evaluators->pluck('id')->all(),
        externalInvitations: [
            ['name' => 'Avaliador Externo', 'email' => 'externo@banca.dev'],
        ],
    );

    $second = $createChallenge->execute(
        creator: $admin,
        title: 'Desafio Backend Laravel',
        formula: 'code',
        criteria: [
            new CriterionInput(name: 'Código', key: 'code'),
        ],
    );

    expect($first->slug)->toBe('desafio-backend-laravel')
        ->and($second->slug)->toBe('desafio-backend-laravel-2')
        ->and($first->status)->toBe(ChallengeStatus::DRAFT)
        ->and($first->criteria)->toHaveCount(2)
        ->and($first->evaluators)->toHaveCount(0)
        ->and($first->invitations)->toHaveCount(3);

    Mail::assertQueued(EvaluatorInvitationMail::class, 3);
});

it('rejects challenge creation when formula references unknown criteria without persisting', function (): void {
    $admin = User::factory()->admin()->create();
    $createChallenge = app(CreateChallengeAction::class);

    expect(fn () => $createChallenge->execute(
        creator: $admin,
        title: 'Desafio Inválido',
        formula: '(code + nonexistent) / 2',
        criteria: [
            new CriterionInput(name: 'Código', key: 'code'),
        ],
    ))->toThrow(InvalidFormulaException::class)
        ->and(Challenge::count())->toBe(0);
});

it('rejects challenge creation by non-admin users', function (): void {
    $evaluator = User::factory()->evaluator()->create();
    $createChallenge = app(CreateChallengeAction::class);

    expect(fn () => $createChallenge->execute(
        creator: $evaluator,
        title: 'Desafio Bloqueado',
        formula: 'code',
        criteria: [new CriterionInput(name: 'Código', key: 'code')],
    ))->toThrow(ChallengeException::class, 'Apenas administradores podem criar desafios');
});

it('rejects attaching non-evaluator users to a challenge', function (): void {
    $admin = User::factory()->admin()->create();
    $candidate = User::factory()->candidate()->create();
    $createChallenge = app(CreateChallengeAction::class);

    expect(fn () => $createChallenge->execute(
        creator: $admin,
        title: 'Desafio Pool Inválido',
        formula: 'code',
        criteria: [new CriterionInput(name: 'Código', key: 'code')],
        evaluatorIds: [$candidate->id],
    ))->toThrow(ChallengeException::class, 'Todos os avaliadores vinculados precisam ter o perfil de avaliador')
        ->and(Challenge::count())->toBe(0);
});

it('rejects duplicate criterion keys and invalid score ranges', function (): void {
    $admin = User::factory()->admin()->create();
    $createChallenge = app(CreateChallengeAction::class);

    expect(fn () => $createChallenge->execute(
        creator: $admin,
        title: 'Critérios Duplicados',
        formula: 'code',
        criteria: [
            new CriterionInput(name: 'Código 1', key: 'code'),
            new CriterionInput(name: 'Código 2', key: 'code'),
        ],
    ))->toThrow(ChallengeException::class, "A chave de critério 'code' está duplicada neste desafio");

    expect(fn () => $createChallenge->execute(
        creator: $admin,
        title: 'Faixa Inválida',
        formula: 'code',
        criteria: [
            new CriterionInput(name: 'Código', key: 'code', minScore: 10, maxScore: 5),
        ],
    ))->toThrow(ChallengeException::class, "A nota mínima do critério 'code' deve ser menor que a nota máxima");
});

it('allows a candidate to submit once to an open challenge and blocks duplicates or non-candidates', function (): void {
    $challenge = Challenge::factory()->open()->create();
    $candidate = User::factory()->candidate()->create();
    $evaluator = User::factory()->evaluator()->create();

    $challenge->enrolledCandidates()->attach($candidate->id, ['enrolled_at' => now()]);

    $submitEntry = app(SubmitChallengeEntryAction::class);

    $submission = $submitEntry->execute(
        challenge: $challenge,
        candidate: $candidate,
        title: 'Minha solução ScoreBench',
        repositoryUrl: 'https://github.com/franboisefran/scorebench',
    );

    expect($submission->candidate_id)->toBe($candidate->id)
        ->and($submission->submitted_at)->not->toBeNull();

    expect(fn () => $submitEntry->execute(
        challenge: $challenge,
        candidate: $candidate,
        title: 'Segunda tentativa',
    ))->toThrow(ChallengeException::class, 'Este candidato já enviou uma submissão para este desafio');

    expect(fn () => $submitEntry->execute(
        challenge: $challenge,
        candidate: $evaluator,
        title: 'Avaliador tentando submeter',
    ))->toThrow(ChallengeException::class, 'Apenas candidatos podem enviar submissões');
});

it('rejects candidate submissions when challenge is not open', function (): void {
    $challenge = Challenge::factory()->evaluating()->create();
    $candidate = User::factory()->candidate()->create();

    $submitEntry = app(SubmitChallengeEntryAction::class);

    expect(fn () => $submitEntry->execute(
        challenge: $challenge,
        candidate: $candidate,
        title: 'Envio fora do prazo',
    ))->toThrow(ChallengeException::class, "O desafio com status 'Em avaliação' não está aceitando submissões");
});
