<?php

declare(strict_types=1);

use App\Http\Controllers\ChallengeAllocationController;
use App\Http\Controllers\ChallengeController;
use App\Http\Controllers\ChallengeEnrollmentController;
use App\Http\Controllers\ChallengeRankingController;
use App\Http\Controllers\ChallengeRankingExportController;
use App\Http\Controllers\ChallengeStatusController;
use App\Http\Controllers\CloneChallengeController;
use App\Http\Controllers\EvaluationAssignmentController;
use App\Http\Controllers\EvaluatorInvitationController;
use App\Http\Controllers\SubmissionAllocationController;
use App\Http\Controllers\SubmissionAppealController;
use App\Http\Controllers\SubmissionCertificateController;
use App\Http\Controllers\SubmissionController;
use App\Http\Controllers\SubmissionHomologationController;
use App\Http\Controllers\UserManagementController;
use App\Http\Controllers\VerifyCertificateController;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth', 'verified'])->group(function (): void {
    Route::get('challenges', [ChallengeController::class, 'index'])->name('challenges.index');
    Route::get('challenges/create', [ChallengeController::class, 'create'])->name('challenges.create');
    Route::post('challenges', [ChallengeController::class, 'store'])->name('challenges.store');
    Route::get('challenges/{challenge:slug}', [ChallengeController::class, 'show'])->name('challenges.show');
    Route::get('challenges/{challenge:slug}/edit', [ChallengeController::class, 'edit'])->name('challenges.edit');
    Route::put('challenges/{challenge:slug}', [ChallengeController::class, 'update'])->name('challenges.update');
    Route::post('challenges/{challenge:slug}/clone', CloneChallengeController::class)->name('challenges.clone');
    Route::get('challenges/{challenge:slug}/briefing', [ChallengeController::class, 'downloadBriefing'])->name('challenges.briefing');
    Route::delete('challenges/{challenge:slug}', [ChallengeController::class, 'destroy'])->name('challenges.destroy');
    Route::get('challenges/{challenge:slug}/closure-document', [ChallengeController::class, 'downloadClosureDocument'])
        ->name('challenges.closure-document');
    Route::patch('challenges/{challenge:slug}/status', ChallengeStatusController::class)->name('challenges.status.update');
    Route::post('challenges/{challenge:slug}/allocate', ChallengeAllocationController::class)->name('challenges.allocate');
    Route::post('challenges/{challenge:slug}/enrollment', [ChallengeEnrollmentController::class, 'store'])
        ->name('challenges.enrollment.store');
    Route::delete('challenges/{challenge:slug}/enrollment', [ChallengeEnrollmentController::class, 'destroy'])
        ->name('challenges.enrollment.destroy');

    Route::get('challenges/{challenge:slug}/ranking', ChallengeRankingController::class)->name('challenges.ranking');
    Route::get('challenges/{challenge:slug}/ranking/pdf', [ChallengeRankingExportController::class, 'pdf'])
        ->middleware('throttle:pdf-exports')
        ->name('challenges.ranking.pdf');
    Route::get('challenges/{challenge:slug}/ranking/csv', [ChallengeRankingExportController::class, 'csv'])->name('challenges.ranking.csv');

    Route::patch('challenges/{challenge:slug}/submissions/{submission}/homologation', [SubmissionHomologationController::class, 'update'])
        ->name('challenges.submissions.homologation.update');
    Route::post('challenges/{challenge:slug}/homologation/approve-all', [SubmissionHomologationController::class, 'approveAll'])
        ->name('challenges.homologation.approve-all');
    Route::get('challenges/{challenge:slug}/homologation/pdf', [SubmissionHomologationController::class, 'pdf'])
        ->middleware('throttle:pdf-exports')
        ->name('challenges.homologation.pdf');
    Route::post('challenges/{challenge:slug}/submissions/{submission}/appeal/resolve', [SubmissionHomologationController::class, 'resolveAppeal'])
        ->name('challenges.submissions.appeal.resolve');

    Route::post('challenges/{challenge:slug}/submissions/{submission}/assignments', [SubmissionAllocationController::class, 'store'])
        ->name('challenges.submissions.assignments.store');
    Route::patch('challenges/{challenge:slug}/submissions/{submission}/assignments/{assignment}', [SubmissionAllocationController::class, 'update'])
        ->name('challenges.submissions.assignments.update');
    Route::delete('challenges/{challenge:slug}/submissions/{submission}/assignments/{assignment}', [SubmissionAllocationController::class, 'destroy'])
        ->name('challenges.submissions.assignments.destroy');
    Route::post('submissions/{submission}/appeal', [SubmissionAppealController::class, 'store'])
        ->middleware('throttle:submissions')
        ->name('submissions.appeal.store');

    Route::post('challenges/{challenge:slug}/invitations', [EvaluatorInvitationController::class, 'store'])
        ->middleware('throttle:invitations')
        ->name('challenges.invitations.store');
    Route::delete('challenges/{challenge:slug}/invitations/{invitation}', [EvaluatorInvitationController::class, 'revoke'])
        ->name('challenges.invitations.revoke');

    Route::post('my-invitations/{invitation}/accept', [EvaluatorInvitationController::class, 'acceptAuthenticated'])
        ->name('invitations.authenticated.accept');
    Route::post('my-invitations/{invitation}/decline', [EvaluatorInvitationController::class, 'declineAuthenticated'])
        ->name('invitations.authenticated.decline');

    Route::post('challenges/{challenge:slug}/submissions', [SubmissionController::class, 'store'])
        ->middleware('throttle:submissions')
        ->name('challenges.submissions.store');
    Route::get('submissions/{submission}', [SubmissionController::class, 'show'])->name('submissions.show');
    Route::get('submissions/{submission}/archive', [SubmissionController::class, 'downloadArchive'])->name('submissions.archive');
    Route::get('submissions/{submission}/certificate', SubmissionCertificateController::class)
        ->middleware('throttle:pdf-exports')
        ->name('submissions.certificate');

    Route::get('evaluations', [EvaluationAssignmentController::class, 'index'])->name('evaluations.index');
    Route::get('evaluations/{assignment}', [EvaluationAssignmentController::class, 'show'])->name('evaluations.show');
    Route::post('evaluations/{assignment}/submit', [EvaluationAssignmentController::class, 'submit'])->name('evaluations.submit');

    Route::get('users', [UserManagementController::class, 'index'])->name('users.index');
    Route::post('users', [UserManagementController::class, 'store'])->name('users.store');
    Route::patch('users/{user}/role', [UserManagementController::class, 'updateRole'])->name('users.role.update');
});

Route::middleware('throttle:invitations')->group(function (): void {
    Route::get('invitations/{token}', [EvaluatorInvitationController::class, 'show'])->name('invitations.show');
    Route::post('invitations/{token}/accept', [EvaluatorInvitationController::class, 'accept'])->name('invitations.accept');
    Route::post('invitations/{token}/decline', [EvaluatorInvitationController::class, 'decline'])->name('invitations.decline');
});

Route::middleware('throttle:certificate-verify')->group(function (): void {
    Route::get('certificates/verify', VerifyCertificateController::class)->name('certificates.verify');
    Route::get('certificates/{code}', VerifyCertificateController::class)->name('certificates.show');
});
