<?php

declare(strict_types=1);

namespace Database\Seeders;

use App\Actions\Certificates\SubmissionCertificateAction;
use App\Domain\Evaluation\Services\FormulaEngine;
use App\Enums\AssignmentStatus;
use App\Enums\ChallengeDifficulty;
use App\Enums\ChallengeStatus;
use App\Enums\HomologationStatus;
use App\Enums\InvitationStatus;
use App\Enums\SubmissionFormat;
use App\Enums\UserRole;
use App\Models\Challenge;
use App\Models\Criterion;
use App\Models\EvaluationAssignment;
use App\Models\EvaluatorInvitation;
use App\Models\Submission;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class DemoSeeder extends Seeder
{
    private const string DEMO_PASSWORD = 'ScoreBench@2026';

    /**
     * @var list<string>
     */
    private const array DEMO_SLUGS = [
        'demo-fluxo-convites-banca',
        'demo-homologacao-anexos',
        'demo-avaliacao-cega-divergencia',
        'demo-ranking-certificados',
    ];

    public function run(
        FormulaEngine $formulaEngine,
        SubmissionCertificateAction $certificateAction,
    ): void {
        if (app()->isProduction()) {
            $this->command?->warn('DemoSeeder ignorado em ambiente de produção.');

            return;
        }

        $externalInviteToken = Str::random(64);
        $sampleCertificateCode = '';

        DB::transaction(function () use ($formulaEngine, $certificateAction, $externalInviteToken, &$sampleCertificateCode): void {
            Challenge::withTrashed()->whereIn('slug', self::DEMO_SLUGS)->forceDelete();

            // 1. Usuários de demonstração (preserva contas já existentes no banco)
            $admin = $this->upsertUser('Coordenação ScoreBench', 'admin@scorebench.test', UserRole::ADMIN);

            $evalAna = $this->upsertUser('Ana Beatriz (Back-end)', 'avaliador1@scorebench.test', UserRole::EVALUATOR);
            $evalCarlos = $this->upsertUser('Carlos Eduardo (Full-Stack)', 'avaliador2@scorebench.test', UserRole::EVALUATOR);
            $evalMarina = $this->upsertUser('Marina Costa (QA & Segurança)', 'avaliador3@scorebench.test', UserRole::EVALUATOR);

            $candLucas = $this->upsertUser('Lucas Mendes', 'candidato1@scorebench.test', UserRole::CANDIDATE);
            $candJuliana = $this->upsertUser('Juliana Rocha', 'candidato2@scorebench.test', UserRole::CANDIDATE);
            $candRafael = $this->upsertUser('Rafael Nogueira', 'candidato3@scorebench.test', UserRole::CANDIDATE);
            $candBeatriz = $this->upsertUser('Beatriz Almeida', 'candidato4@scorebench.test', UserRole::CANDIDATE);

            // =========================================================================
            // DESAFIO 1 (DRAFT): Formação de banca com convite aceito, pendente e recusado
            // =========================================================================
            $draft = Challenge::create([
                'created_by' => $admin->id,
                'title' => 'ScoreBench Lab 01: Fluxo de Convites e Formação de Banca',
                'slug' => 'demo-fluxo-convites-banca',
                'description' => 'Projete o fluxo completo de composição de banca técnica com convites internos e externos, prazo de resposta configurável, justificativa de recusa e bloqueio automático na abertura do edital.',
                'track' => 'Back-end',
                'difficulty' => ChallengeDifficulty::INTERMEDIATE,
                'allowed_languages' => ['PHP', 'Laravel', 'PostgreSQL', 'Pest'],
                'submission_format' => SubmissionFormat::BOTH,
                'invitation_deadline' => now()->addDays(4),
                'submission_deadline' => now()->addDays(14),
                'starter_url' => 'https://github.com/scorebench/lab-01-banca-starter',
                'formula' => '(arquitetura * 0.4) + (seguranca * 0.35) + (testes * 0.25)',
                'passing_score' => 7.0,
                'blind_review' => false,
                'divergence_threshold' => 2.5,
                'evaluators_per_submission' => 2,
                'status' => ChallengeStatus::DRAFT,
            ]);

            $this->createCriteria($draft, [
                ['name' => 'Arquitetura e Domínio', 'key' => 'arquitetura', 'min' => 0, 'max' => 10, 'order' => 1],
                ['name' => 'Segurança e Tokens', 'key' => 'seguranca', 'min' => 0, 'max' => 10, 'order' => 2],
                ['name' => 'Testes Automatizados', 'key' => 'testes', 'min' => 0, 'max' => 10, 'order' => 3],
            ]);

            // Ana aceitou -> já entra na banca confirmada
            $draft->evaluators()->attach($evalAna->id);
            $this->createInvitation($draft, $admin, $evalAna->email, $evalAna->name, InvitationStatus::ACCEPTED, $evalAna);

            // Carlos ainda não respondeu -> aparece no Dashboard e em /challenges dele
            $this->createInvitation($draft, $admin, $evalCarlos->email, $evalCarlos->name, InvitationStatus::PENDING);

            // Marina recusou com justificativa -> aparece no histórico do admin
            $this->createInvitation(
                $draft,
                $admin,
                $evalMarina->email,
                $evalMarina->name,
                InvitationStatus::DECLINED,
                declineReason: 'Agenda comprometida com bancas de TCC nesta quinzena.',
            );

            // Convidado externo sem conta -> link direto com token para testar primeiro acesso
            $this->createInvitation(
                $draft,
                $admin,
                'especialista.externo@scorebench.test',
                'Dr. Henrique Vasconcelos',
                InvitationStatus::PENDING,
                plainToken: $externalInviteToken,
            );

            // =========================================================================
            // DESAFIO 2 (OPEN): Edital .md, anexos .zip e fila de homologação mista
            // =========================================================================
            $briefingPath = 'challenges/briefings/demo-scorebench-edital.md';
            $briefingContent = <<<'MD'
# Especificação Técnica — ScoreBench Lab 02 (Homologação e Edital)

## Contexto
Implemente o módulo de triagem e homologação de entregas técnicas antes da distribuição para os avaliadores.

## Requisitos Obrigatórios
1. Toda submissão enviada por candidatos deve iniciar com status **Pendente**.
2. O administrador pode **Homologar** individualmente, **Homologar pendentes em lote** ou **Indeferir** com justificativa obrigatória.
3. A alocação de avaliadores deve ser bloqueada enquanto houver entregas pendentes de homologação.
4. Submissões indeferidas não recebem avaliadores, não entram no ranking e não emitem certificado.
5. Geração de relatório oficial de homologação em PDF.
MD;
            Storage::put($briefingPath, $briefingContent);

            $archivePath = 'submissions/archives/demo-entrega-lucas.zip';
            $minimalZipBinary = "PK\x05\x06".str_repeat("\x00", 18);
            Storage::put($archivePath, $minimalZipBinary);

            $open = Challenge::create([
                'created_by' => $admin->id,
                'title' => 'ScoreBench Lab 02: Módulo de Homologação e Gestão de Edital',
                'slug' => 'demo-homologacao-anexos',
                'description' => 'Construa o pipeline de submissão com suporte a repositório Git ou pacote .zip, download protegido por Policy e triagem administrativa de homologação com emissão de ata em PDF.',
                'track' => 'Full-Stack',
                'difficulty' => ChallengeDifficulty::INTERMEDIATE,
                'allowed_languages' => ['PHP', 'Laravel', 'React', 'TypeScript', 'PostgreSQL'],
                'submission_format' => SubmissionFormat::BOTH,
                'invitation_deadline' => now()->subDays(2),
                'submission_deadline' => now()->addDays(7),
                'starter_url' => 'https://github.com/scorebench/lab-02-homologacao-starter',
                'briefing_path' => $briefingPath,
                'briefing_original_name' => 'edital-scorebench-lab-02.md',
                'briefing_size' => strlen($briefingContent),
                'formula' => '(conformidade * 0.45) + (ux_fluxo * 0.3) + (testes * 0.25)',
                'passing_score' => 7.0,
                'blind_review' => false,
                'divergence_threshold' => 2.5,
                'evaluators_per_submission' => 2,
                'status' => ChallengeStatus::OPEN,
            ]);

            $this->createCriteria($open, [
                ['name' => 'Conformidade com o Edital', 'key' => 'conformidade', 'min' => 0, 'max' => 10, 'order' => 1],
                ['name' => 'Fluxo e UX Neobrutalista', 'key' => 'ux_fluxo', 'min' => 0, 'max' => 10, 'order' => 2],
                ['name' => 'Cobertura de Testes', 'key' => 'testes', 'min' => 0, 'max' => 10, 'order' => 3],
            ]);

            $open->evaluators()->attach([$evalAna->id, $evalCarlos->id]);
            $this->createInvitation($open, $admin, $evalAna->email, $evalAna->name, InvitationStatus::ACCEPTED, $evalAna);
            $this->createInvitation($open, $admin, $evalCarlos->email, $evalCarlos->name, InvitationStatus::ACCEPTED, $evalCarlos);

            // Lucas: Homologada (com repositório e .zip)
            Submission::create([
                'challenge_id' => $open->id,
                'candidate_id' => $candLucas->id,
                'title' => 'Triagem ScoreBench com PDF e Policies',
                'repository_url' => 'https://github.com/demo-candidate/scorebench-homologacao',
                'tech_stack' => 'PHP 8.4, Laravel 13, React 19, Inertia, DomPDF',
                'demo_url' => 'https://homologacao-demo.scorebench.test',
                'archive_path' => $archivePath,
                'archive_original_name' => 'lucas-mendes-homologacao.zip',
                'archive_size' => strlen($minimalZipBinary),
                'notes' => 'Inclui testes de policy para download de edital e pacote .zip com header nosniff.',
                'submitted_at' => now()->subHours(18),
                'homologation_status' => HomologationStatus::APPROVED,
                'homologated_at' => now()->subHours(12),
                'homologated_by' => $admin->id,
            ]);

            // Juliana: Pendente (para testar homologação manual ou em lote)
            Submission::create([
                'challenge_id' => $open->id,
                'candidate_id' => $candJuliana->id,
                'title' => 'Portal de Triagem e Ata de Homologação',
                'repository_url' => 'https://github.com/demo-candidate/portal-triagem-sb',
                'tech_stack' => 'Laravel, React, TypeScript, PostgreSQL',
                'notes' => 'Fluxo de aprovação em lote e filtros por status no painel administrativo.',
                'submitted_at' => now()->subHours(6),
                'homologation_status' => HomologationStatus::PENDING,
            ]);

            // Rafael: Indeferida com justificativa
            Submission::create([
                'challenge_id' => $open->id,
                'candidate_id' => $candRafael->id,
                'title' => 'Entrega Inicial Sem Acesso Público',
                'repository_url' => 'https://github.com/demo-candidate/repo-privado',
                'tech_stack' => 'Laravel, Vue',
                'submitted_at' => now()->subHours(24),
                'homologation_status' => HomologationStatus::REJECTED,
                'homologation_notes' => 'Repositório privado sem permissão de leitura e ausência de pacote .zip alternativo.',
                'homologated_at' => now()->subHours(10),
                'homologated_by' => $admin->id,
            ]);

            // Beatriz ainda NÃO enviou neste desafio -> perfeita para testar o formulário de submissão

            // =========================================================================
            // DESAFIO 3 (EVALUATING): Avaliação Cega (.zip exclusivo) + Alerta de Divergência
            // =========================================================================
            $evaluating = Challenge::create([
                'created_by' => $admin->id,
                'title' => 'ScoreBench Lab 03: Avaliação Cega e Detecção de Divergência',
                'slug' => 'demo-avaliacao-cega-divergencia',
                'description' => 'Desenvolva o painel de avaliação técnica com anonimização de candidatos (Blind Review), entrega exclusiva em pacote .zip, alocação balanceada por carga e alerta automático de discrepância entre notas da banca.',
                'track' => 'Arquitetura',
                'difficulty' => ChallengeDifficulty::ADVANCED,
                'allowed_languages' => ['PHP', 'Laravel', 'React', 'TypeScript', 'Docker'],
                'submission_format' => SubmissionFormat::ARCHIVE,
                'invitation_deadline' => now()->subDays(8),
                'submission_deadline' => now()->subDays(2),
                'formula' => '(dominio * 0.5) + (ux_neobrutalista * 0.3) + (testes * 0.2)',
                'passing_score' => 7.0,
                'blind_review' => true,
                'divergence_threshold' => 2.5,
                'evaluators_per_submission' => 2,
                'status' => ChallengeStatus::EVALUATING,
            ]);

            $evalCriteria = $this->createCriteria($evaluating, [
                ['name' => 'Domínio e Isolamento Cego', 'key' => 'dominio', 'min' => 0, 'max' => 10, 'order' => 1],
                ['name' => 'Interface Neobrutalista', 'key' => 'ux_neobrutalista', 'min' => 0, 'max' => 10, 'order' => 2],
                ['name' => 'Testes de Contrato', 'key' => 'testes', 'min' => 0, 'max' => 10, 'order' => 3],
            ]);

            $evaluating->evaluators()->attach([$evalAna->id, $evalCarlos->id, $evalMarina->id]);
            $this->createInvitation($evaluating, $admin, $evalAna->email, $evalAna->name, InvitationStatus::ACCEPTED, $evalAna);
            $this->createInvitation($evaluating, $admin, $evalCarlos->email, $evalCarlos->name, InvitationStatus::ACCEPTED, $evalCarlos);
            $this->createInvitation($evaluating, $admin, $evalMarina->email, $evalMarina->name, InvitationStatus::ACCEPTED, $evalMarina);

            $blindArchive1 = 'submissions/archives/demo-blind-engine.zip';
            $blindArchive2 = 'submissions/archives/demo-blind-allocator.zip';
            $blindArchive3 = 'submissions/archives/demo-blind-divergence.zip';

            Storage::put($blindArchive1, $minimalZipBinary);
            Storage::put($blindArchive2, $minimalZipBinary);
            Storage::put($blindArchive3, $minimalZipBinary);

            $subEval1 = Submission::create([
                'challenge_id' => $evaluating->id,
                'candidate_id' => $candLucas->id,
                'title' => 'Engine de Avaliação Cega e Audit Log',
                'tech_stack' => 'PHP 8.4, Laravel 13, Pest, React 19',
                'archive_path' => $blindArchive1,
                'archive_original_name' => 'blind-review-engine.zip',
                'archive_size' => strlen($minimalZipBinary),
                'notes' => 'Nomes e e-mails mascarados no backend e download do .zip anonimizado.',
                'submitted_at' => now()->subDays(4),
                'homologation_status' => HomologationStatus::APPROVED,
                'homologated_at' => now()->subDays(3),
                'homologated_by' => $admin->id,
            ]);

            $subEval2 = Submission::create([
                'challenge_id' => $evaluating->id,
                'candidate_id' => $candJuliana->id,
                'title' => 'Alocador Round-Robin Balanceado',
                'tech_stack' => 'PHP 8.4, Laravel, PostgreSQL',
                'archive_path' => $blindArchive2,
                'archive_original_name' => 'balanced-allocator.zip',
                'archive_size' => strlen($minimalZipBinary),
                'notes' => 'Garante diferença máxima de 1 submissão por avaliador e idempotência na realocação.',
                'submitted_at' => now()->subDays(3)->subHours(4),
                'homologation_status' => HomologationStatus::APPROVED,
                'homologated_at' => now()->subDays(3),
                'homologated_by' => $admin->id,
            ]);

            $subEval3 = Submission::create([
                'challenge_id' => $evaluating->id,
                'candidate_id' => $candRafael->id,
                'title' => 'Monitor de Divergência de Banca',
                'tech_stack' => 'Laravel, Inertia, TypeScript',
                'archive_path' => $blindArchive3,
                'archive_original_name' => 'divergence-watcher.zip',
                'archive_size' => strlen($minimalZipBinary),
                'notes' => 'Cálculo de amplitude por submissão com alertas destacados no painel do admin.',
                'submitted_at' => now()->subDays(3),
                'homologation_status' => HomologationStatus::APPROVED,
                'homologated_at' => now()->subDays(2),
                'homologated_by' => $admin->id,
            ]);

            // Submissão 1: Ana dá 9.35 e Carlos dá 6.15 -> amplitude 3.20 (>= 2.50 -> alerta de divergência!)
            $this->createCompletedEvaluation(
                $evaluating,
                $subEval1,
                $evalAna,
                $evalCriteria,
                $formulaEngine,
                ['dominio' => 9.5, 'ux_neobrutalista' => 9.0, 'testes' => 9.5],
                'Mascaramento impecável no backend e excelente suíte de testes.',
            );
            $this->createCompletedEvaluation(
                $evaluating,
                $subEval1,
                $evalCarlos,
                $evalCriteria,
                $formulaEngine,
                ['dominio' => 6.0, 'ux_neobrutalista' => 6.5, 'testes' => 6.0],
                'Funciona bem, mas senti falta de validação extra nos relatórios exportados.',
            );

            // Submissão 2: Marina já avaliou (8.55), Ana tem avaliação PENDENTE para testar Blind Review na mão
            $this->createCompletedEvaluation(
                $evaluating,
                $subEval2,
                $evalMarina,
                $evalCriteria,
                $formulaEngine,
                ['dominio' => 8.5, 'ux_neobrutalista' => 9.0, 'testes' => 8.0],
                'Distribuição justa e limpa, código muito legível.',
            );
            EvaluationAssignment::create([
                'challenge_id' => $evaluating->id,
                'submission_id' => $subEval2->id,
                'evaluator_id' => $evalAna->id,
                'status' => AssignmentStatus::PENDING,
            ]);

            // Submissão 3: Carlos e Marina com avaliações PENDENTES
            EvaluationAssignment::create([
                'challenge_id' => $evaluating->id,
                'submission_id' => $subEval3->id,
                'evaluator_id' => $evalCarlos->id,
                'status' => AssignmentStatus::PENDING,
            ]);
            EvaluationAssignment::create([
                'challenge_id' => $evaluating->id,
                'submission_id' => $subEval3->id,
                'evaluator_id' => $evalMarina->id,
                'status' => AssignmentStatus::PENDING,
            ]);

            // =========================================================================
            // DESAFIO 4 (CLOSED): Ranking determinístico com desempate, corte e certificados
            // =========================================================================
            $closed = Challenge::create([
                'created_by' => $admin->id,
                'title' => 'ScoreBench Lab 04: Engine de Ranking Determinístico e Certificados',
                'slug' => 'demo-ranking-certificados',
                'description' => 'Implemente um parser seguro de fórmulas matemáticas (Shunting-yard), cálculo de ranking com desempate determinístico por ordem de critérios, nota de corte, exportação PDF/CSV e certificados com HMAC verificável.',
                'track' => 'Full-Stack',
                'difficulty' => ChallengeDifficulty::ADVANCED,
                'allowed_languages' => ['PHP', 'Laravel', 'React', 'TypeScript', 'PostgreSQL'],
                'submission_format' => SubmissionFormat::REPOSITORY,
                'invitation_deadline' => now()->subDays(18),
                'submission_deadline' => now()->subDays(8),
                'formula' => '(arquitetura * 0.5) + (implementacao * 0.3) + (documentacao * 0.2)',
                'passing_score' => 7.0,
                'blind_review' => false,
                'divergence_threshold' => 2.5,
                'evaluators_per_submission' => 2,
                'status' => ChallengeStatus::CLOSED,
                'closed_at' => now()->subDays(2),
            ]);

            $closedCriteria = $this->createCriteria($closed, [
                ['name' => 'Arquitetura e Domínio', 'key' => 'arquitetura', 'min' => 0, 'max' => 10, 'order' => 1],
                ['name' => 'Implementação e Testes', 'key' => 'implementacao', 'min' => 0, 'max' => 10, 'order' => 2],
                ['name' => 'Documentação e UX', 'key' => 'documentacao', 'min' => 0, 'max' => 10, 'order' => 3],
            ]);

            $closed->evaluators()->attach([$evalAna->id, $evalCarlos->id]);
            $this->createInvitation($closed, $admin, $evalAna->email, $evalAna->name, InvitationStatus::ACCEPTED, $evalAna);
            $this->createInvitation($closed, $admin, $evalCarlos->email, $evalCarlos->name, InvitationStatus::ACCEPTED, $evalCarlos);

            $subGold = Submission::create([
                'challenge_id' => $closed->id,
                'candidate_id' => $candLucas->id,
                'title' => 'FormulaEngine Shunting-yard + Certificados HMAC',
                'repository_url' => 'https://github.com/demo-candidate/formula-engine-hmac',
                'tech_stack' => 'PHP 8.4, Laravel 13, Pest, DomPDF',
                'submitted_at' => now()->subDays(10),
                'homologation_status' => HomologationStatus::APPROVED,
                'homologated_at' => now()->subDays(9),
                'homologated_by' => $admin->id,
            ]);

            $subSilver = Submission::create([
                'challenge_id' => $closed->id,
                'candidate_id' => $candJuliana->id,
                'title' => 'Ranking Determinístico com Exportação PDF/CSV',
                'repository_url' => 'https://github.com/demo-candidate/ranking-deterministico',
                'tech_stack' => 'PHP 8.4, Laravel 13, React 19, TypeScript',
                'submitted_at' => now()->subDays(10)->subHours(2),
                'homologation_status' => HomologationStatus::APPROVED,
                'homologated_at' => now()->subDays(9),
                'homologated_by' => $admin->id,
            ]);

            $subBronze = Submission::create([
                'challenge_id' => $closed->id,
                'candidate_id' => $candRafael->id,
                'title' => 'Validador de Fórmulas e Relatórios ScoreBench',
                'repository_url' => 'https://github.com/demo-candidate/validador-formulas',
                'tech_stack' => 'Laravel, PostgreSQL, Tailwind',
                'submitted_at' => now()->subDays(9),
                'homologation_status' => HomologationStatus::APPROVED,
                'homologated_at' => now()->subDays(9),
                'homologated_by' => $admin->id,
            ]);

            $subBelowCutoff = Submission::create([
                'challenge_id' => $closed->id,
                'candidate_id' => $candBeatriz->id,
                'title' => 'Protótipo de Ranking e Emissão de Certificados',
                'repository_url' => 'https://github.com/demo-candidate/prototipo-ranking',
                'tech_stack' => 'PHP, Laravel, React',
                'submitted_at' => now()->subDays(9)->addHours(3),
                'homologation_status' => HomologationStatus::APPROVED,
                'homologated_at' => now()->subDays(9),
                'homologated_by' => $admin->id,
            ]);

            // Ouro (8.70 — empata na média com Prata, vence no critério #1 arquitetura: 9.5 vs 8.5)
            foreach ([$evalAna, $evalCarlos] as $evaluator) {
                $this->createCompletedEvaluation(
                    $closed,
                    $subGold,
                    $evaluator,
                    $closedCriteria,
                    $formulaEngine,
                    ['arquitetura' => 9.5, 'implementacao' => 8.0, 'documentacao' => 7.75],
                    'Excelente isolamento de domínio e parser protegido contra expressões maliciosas.',
                );
            }

            // Prata (8.70 — mesma nota final, arquitetura 8.5)
            foreach ([$evalAna, $evalCarlos] as $evaluator) {
                $this->createCompletedEvaluation(
                    $closed,
                    $subSilver,
                    $evaluator,
                    $closedCriteria,
                    $formulaEngine,
                    ['arquitetura' => 8.5, 'implementacao' => 9.5, 'documentacao' => 8.0],
                    'Implementação e cobertura de testes impecáveis; exportações PDF/CSV muito bem acabadas.',
                );
            }

            // Bronze (7.60 — aprovado)
            foreach ([$evalAna, $evalCarlos] as $evaluator) {
                $this->createCompletedEvaluation(
                    $closed,
                    $subBronze,
                    $evaluator,
                    $closedCriteria,
                    $formulaEngine,
                    ['arquitetura' => 7.5, 'implementacao' => 7.5, 'documentacao' => 8.0],
                    'Boa entrega geral, com documentação clara e todos os requisitos atendidos.',
                );
            }

            // 4º lugar (6.15 — abaixo da nota de corte 7.0 -> Não classificado, certificado de Participação)
            foreach ([$evalAna, $evalCarlos] as $evaluator) {
                $this->createCompletedEvaluation(
                    $closed,
                    $subBelowCutoff,
                    $evaluator,
                    $closedCriteria,
                    $formulaEngine,
                    ['arquitetura' => 6.0, 'implementacao' => 6.5, 'documentacao' => 6.0],
                    'Estrutura inicial funcional, mas faltaram testes de borda e validação de divisão por zero.',
                );
            }

            $sampleCertificateCode = $certificateAction->makeVerificationCode($subGold);
        });

        $this->command?->newLine();
        $this->command?->info('DemoSeeder concluído com sucesso! Senha padrão (novos usuários): '.self::DEMO_PASSWORD);
        $this->command?->line('  Admin:       admin@scorebench.test');
        $this->command?->line('  Avaliadores: avaliador1@scorebench.test | avaliador2@scorebench.test | avaliador3@scorebench.test');
        $this->command?->line('  Candidatos:  candidato1@scorebench.test | candidato2@scorebench.test | candidato3@scorebench.test | candidato4@scorebench.test');
        $this->command?->newLine();
        $this->command?->info('Link de convite externo (Lab 01 — Rascunho):');
        $this->command?->line('  '.url("/invitations/{$externalInviteToken}"));
        $this->command?->info('Código de certificado válido (Lab 04 — 1º Lugar Ouro):');
        $this->command?->line("  {$sampleCertificateCode}  (validar em ".url('/certificates/verify').')');
        $this->command?->newLine();
    }

    private function upsertUser(string $name, string $email, UserRole $role): User
    {
        $user = User::query()->firstOrNew(['email' => $email]);

        if (! $user->exists) {
            $user->forceFill([
                'name' => $name,
                'password' => self::DEMO_PASSWORD,
                'role' => $role,
                'email_verified_at' => now(),
            ])->save();

            return $user;
        }

        if ($user->email_verified_at === null) {
            $user->email_verified_at = now();
            $user->save();
        }

        return $user;
    }

    /**
     * @param  list<array{name: string, key: string, min: float|int, max: float|int, order: int}>  $items
     * @return array<string, Criterion>
     */
    private function createCriteria(Challenge $challenge, array $items): array
    {
        $byKey = [];

        foreach ($items as $item) {
            $byKey[$item['key']] = $challenge->criteria()->create([
                'name' => $item['name'],
                'key' => $item['key'],
                'min_score' => $item['min'],
                'max_score' => $item['max'],
                'sort_order' => $item['order'],
            ]);
        }

        return $byKey;
    }

    private function createInvitation(
        Challenge $challenge,
        User $inviter,
        string $email,
        ?string $name,
        InvitationStatus $status,
        ?User $acceptedUser = null,
        ?string $declineReason = null,
        ?string $plainToken = null,
    ): EvaluatorInvitation {
        $token = $plainToken ?? Str::random(64);
        $respondedAt = $status === InvitationStatus::PENDING ? null : now()->subDay();

        return EvaluatorInvitation::create([
            'challenge_id' => $challenge->id,
            'invited_by' => $inviter->id,
            'accepted_user_id' => $acceptedUser?->id,
            'name' => $name,
            'email' => Str::lower($email),
            'token_hash' => hash('sha256', $token),
            'status' => $status,
            'decline_reason' => $declineReason,
            'expires_at' => $challenge->invitation_deadline ?? now()->addDays(7),
            'responded_at' => $respondedAt,
        ]);
    }

    /**
     * @param  array<string, Criterion>  $criteriaByKey
     * @param  array<string, float>  $scores
     */
    private function createCompletedEvaluation(
        Challenge $challenge,
        Submission $submission,
        User $evaluator,
        array $criteriaByKey,
        FormulaEngine $formulaEngine,
        array $scores,
        string $feedback,
    ): EvaluationAssignment {
        $computed = $formulaEngine->evaluate($challenge->formula, $scores);

        $assignment = EvaluationAssignment::create([
            'challenge_id' => $challenge->id,
            'submission_id' => $submission->id,
            'evaluator_id' => $evaluator->id,
            'status' => AssignmentStatus::COMPLETED,
            'computed_score' => $computed,
            'feedback' => $feedback,
            'completed_at' => now()->subDays(3),
        ]);

        foreach ($scores as $key => $value) {
            $assignment->scores()->create([
                'criterion_id' => $criteriaByKey[$key]->id,
                'score' => $value,
            ]);
        }

        return $assignment;
    }
}
