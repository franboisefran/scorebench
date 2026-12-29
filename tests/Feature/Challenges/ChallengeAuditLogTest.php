<?php

declare(strict_types=1);

use App\Actions\Challenges\CloneChallengeAction;
use App\Actions\Challenges\TransitionChallengeStatusAction;
use App\Actions\Evaluation\AllocateChallengeEvaluatorsAction;
use App\Actions\Evaluation\HomologateSubmissionAction;
use App\Actions\Evaluation\ManageSubmissionAllocationAction;
use App\Actions\Evaluation\ResolveHomologationAppealAction;
use App\Actions\Invitations\AcceptEvaluatorInvitationAction;
use App\Actions\Invitations\DeclineEvaluatorInvitationAction;
use App\Actions\Invitations\InviteEvaluatorAction;
use App\Enums\ChallengeAuditCategory;
use App\Enums\ChallengeAuditEvent;
use App\Enums\ChallengeStatus;
use App\Enums\HomologationAppealStatus;
use App\Enums\HomologationRejectionMode;
use App\Enums\HomologationStatus;
use App\Enums\InvitationStatus;
use App\Models\Challenge;
use App\Models\ChallengeAuditLog;
use App\Models\EvaluatorInvitation;
use App\Models\Submission;
use App\Models\User;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Notification;
use Inertia\Testing\AssertableInertia as Assert;

it('restricts challenge audit timeline access to admins', function (): void {
    $admin = User::factory()->admin()->create();
    $evaluator = User::factory()->evaluator()->create();
    $candidate = User::factory()->candidate()->create();

    $challenge = Challenge::factory()->open()->create(['created_by' => $admin->id]);
    $challenge->evaluators()->attach($evaluator->id);

    $this->actingAs($candidate)->get("/challenges/{$challenge->slug}/audit")->assertForbidden();
    $this->actingAs($evaluator)->get("/challenges/{$challenge->slug}/audit")->assertForbidden();

    $this->actingAs($admin)
        ->get("/challenges/{$challenge->slug}/audit")
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('challenges/audit')
            ->where('challenge.slug', $challenge->slug));
});

it('records lifecycle, board, homologation, appeal, and allocation events on the audit timeline', function (): void {
    Mail::fake();
    Notification::fake();

    $admin = User::factory()->admin()->create();
    $evaluatorA = User::factory()->evaluator()->create(['name' => 'Avaliadora Ana']);
    $evaluatorB = User::factory()->evaluator()->create(['name' => 'Avaliador Bruno']);
    $candidateA = User::factory()->candidate()->create();
    $candidateB = User::factory()->candidate()->create();

    $source = Challenge::factory()->create([
        'created_by' => $admin->id,
        'status' => ChallengeStatus::DRAFT,
        'evaluators_per_submission' => 1,
    ]);

    // Clone
    $clone = app(CloneChallengeAction::class)->execute($admin, $source);
    expect($clone->auditLogs()->where('event', ChallengeAuditEvent::CHALLENGE_CLONED->value)->exists())->toBeTrue();

    // Invitations: send, accept, decline, revoke, expire
    $inviteAction = app(InviteEvaluatorAction::class);
    $inviteA = $inviteAction->execute($admin, $source, $evaluatorA->email, $evaluatorA->name);
    $inviteDecline = $inviteAction->execute($admin, $source, 'recusa@scorebench.test', 'Convidado Recusa');
    $inviteRevoke = $inviteAction->execute($admin, $source, 'revogar@scorebench.test', 'Convidado Revogado');

    app(AcceptEvaluatorInvitationAction::class)->executeForInvitation($inviteA);
    app(DeclineEvaluatorInvitationAction::class)->executeForInvitation($inviteDecline, 'Sem agenda');

    $this->actingAs($admin)
        ->delete("/challenges/{$source->slug}/invitations/{$inviteRevoke->id}")
        ->assertRedirect();

    EvaluatorInvitation::create([
        'challenge_id' => $source->id,
        'invited_by' => $admin->id,
        'email' => 'expirado@scorebench.test',
        'token_hash' => hash('sha256', 'expired-audit-token'),
        'status' => InvitationStatus::PENDING,
        'expires_at' => now()->subMinute(),
    ]);

    $this->artisan('scorebench:expire-invitations')->assertSuccessful();

    // Status transitions: DRAFT -> OPEN
    $transition = app(TransitionChallengeStatusAction::class);
    $source = $transition->execute($source, ChallengeStatus::OPEN, actor: $admin);

    // Add second evaluator to board for reassignment test
    $source->evaluators()->attach($evaluatorB->id);

    // Submissions, homologation, appeal resolution, batch approval
    $subA = Submission::factory()->create([
        'challenge_id' => $source->id,
        'candidate_id' => $candidateA->id,
        'homologation_status' => HomologationStatus::PENDING,
    ]);
    $subB = Submission::factory()->create([
        'challenge_id' => $source->id,
        'candidate_id' => $candidateB->id,
        'homologation_status' => HomologationStatus::PENDING,
    ]);

    $homologate = app(HomologateSubmissionAction::class);
    $homologate->execute(
        admin: $admin,
        submission: $subA,
        status: HomologationStatus::REJECTED,
        notes: 'Faltou README',
        rejectionMode: HomologationRejectionMode::WITH_APPEAL,
    );

    $subA->update([
        'homologation_appeal_status' => HomologationAppealStatus::PENDING,
        'homologation_appeal_reason' => 'README estava na raiz',
        'homologation_appealed_at' => now(),
    ]);

    app(ResolveHomologationAppealAction::class)->execute($admin, $subA->fresh(), true, 'Confirmado');
    $homologate->approveAllPending($admin, $source);

    // Auto allocation + manual reassign + remove + assign
    $createdAssignments = app(AllocateChallengeEvaluatorsAction::class)->execute($source->fresh(), $admin);
    $firstAssignment = $createdAssignments->firstWhere('submission_id', $subA->id);

    $manualAlloc = app(ManageSubmissionAllocationAction::class);
    $reassigned = $manualAlloc->reassign(
        $source->fresh(),
        $subA->fresh(),
        $firstAssignment,
        $firstAssignment->evaluator_id === $evaluatorA->id ? $evaluatorB : $evaluatorA,
        $admin,
    );
    $manualAlloc->remove($source->fresh(), $subA->fresh(), $reassigned, $admin);
    $manualAlloc->assign($source->fresh(), $subA->fresh(), $evaluatorA, $admin);

    // Close challenge
    $transition->execute($source->fresh(), ChallengeStatus::CLOSED, closureReason: 'Encerramento regular', actor: $admin);

    $recordedEvents = $source->auditLogs()->pluck('event')->map(static fn (ChallengeAuditEvent $e): string => $e->value)->all();

    expect($recordedEvents)->toContain(
        ChallengeAuditEvent::INVITATION_SENT->value,
        ChallengeAuditEvent::INVITATION_ACCEPTED->value,
        ChallengeAuditEvent::INVITATION_DECLINED->value,
        ChallengeAuditEvent::INVITATION_REVOKED->value,
        ChallengeAuditEvent::INVITATION_EXPIRED->value,
        ChallengeAuditEvent::STATUS_CHANGED->value,
        ChallengeAuditEvent::HOMOLOGATION_REJECTED->value,
        ChallengeAuditEvent::APPEAL_RESOLVED->value,
        ChallengeAuditEvent::HOMOLOGATION_BATCH_APPROVED->value,
        ChallengeAuditEvent::ALLOCATION_AUTO_RUN->value,
        ChallengeAuditEvent::ALLOCATION_REASSIGNED->value,
        ChallengeAuditEvent::ALLOCATION_REMOVED->value,
        ChallengeAuditEvent::ALLOCATION_ASSIGNED->value,
        ChallengeAuditEvent::CHALLENGE_CLOSED->value,
    );
});

it('filters by category, actor, search query and paginates audit logs', function (): void {
    $adminA = User::factory()->admin()->create(['name' => 'Admin Alfa']);
    $adminB = User::factory()->admin()->create(['name' => 'Admin Beta']);
    $challenge = Challenge::factory()->open()->create(['created_by' => $adminA->id]);

    for ($i = 1; $i <= 21; $i++) {
        ChallengeAuditLog::create([
            'challenge_id' => $challenge->id,
            'actor_id' => $adminA->id,
            'actor_label' => $adminA->name,
            'category' => ChallengeAuditCategory::HOMOLOGATION,
            'event' => ChallengeAuditEvent::HOMOLOGATION_APPROVED,
            'summary' => "Submissão #{$i} homologada com sucesso",
        ]);
    }

    ChallengeAuditLog::create([
        'challenge_id' => $challenge->id,
        'actor_id' => $adminB->id,
        'actor_label' => $adminB->name,
        'category' => ChallengeAuditCategory::GOVERNANCE,
        'event' => ChallengeAuditEvent::AMENDMENT_PUBLISHED,
        'summary' => 'Retificação #1 publicada ajustando prazo',
    ]);

    ChallengeAuditLog::create([
        'challenge_id' => $challenge->id,
        'actor_id' => null,
        'actor_label' => 'Scheduler automático',
        'category' => ChallengeAuditCategory::BOARD,
        'event' => ChallengeAuditEvent::INVITATION_EXPIRED,
        'summary' => 'Convite expirado automaticamente para fora@scorebench.test',
    ]);

    $this->actingAs($adminA)
        ->get("/challenges/{$challenge->slug}/audit")
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('challenges/audit')
            ->where('counts.all', 23)
            ->where('counts.homologation', 21)
            ->where('counts.governance', 1)
            ->where('counts.board', 1)
            ->where('hasSystemEvents', true)
            ->where('auditLogs.meta.per_page', 20)
            ->where('auditLogs.meta.last_page', 2)
            ->has('auditLogs.data', 20));

    $this->actingAs($adminA)
        ->get("/challenges/{$challenge->slug}/audit?category=governance&actor={$adminB->id}&q=Retifica")
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('auditLogs.data', 1)
            ->where('auditLogs.data.0.event', ChallengeAuditEvent::AMENDMENT_PUBLISHED->value));

    $this->actingAs($adminA)
        ->get("/challenges/{$challenge->slug}/audit?actor=system")
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('auditLogs.data', 1)
            ->where('auditLogs.data.0.is_system', true)
            ->where('auditLogs.data.0.actor_name', 'Scheduler automático'));
});
