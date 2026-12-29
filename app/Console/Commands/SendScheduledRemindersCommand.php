<?php

declare(strict_types=1);

namespace App\Console\Commands;

use App\Enums\AssignmentStatus;
use App\Enums\ChallengeStatus;
use App\Enums\HomologationAppealStatus;
use App\Enums\HomologationStatus;
use App\Models\Challenge;
use App\Models\EvaluationAssignment;
use App\Models\ScheduledReminderLog;
use App\Models\Submission;
use App\Models\User;
use App\Notifications\AppealDeadlineReminder;
use App\Notifications\PendingEvaluationsReminder;
use App\Notifications\SubmissionDeadlineReminder;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class SendScheduledRemindersCommand extends Command
{
    protected $signature = 'scorebench:send-reminders';

    protected $description = 'Enfileira lembretes automáticos e idempotentes de prazos de submissão, recursos e avaliações pendentes';

    public function handle(): int
    {
        $submissionCount = $this->dispatchSubmissionDeadlineReminders();
        $appealCount = $this->dispatchAppealDeadlineReminders();
        $evaluationCount = $this->dispatchPendingEvaluationReminders();

        $this->info(
            "Lembretes enfileirados — submissões: {$submissionCount}, recursos: {$appealCount}, avaliações: {$evaluationCount}",
        );

        return self::SUCCESS;
    }

    private function dispatchSubmissionDeadlineReminders(): int
    {
        $windowHours = max(1, (int) config('scorebench.reminders.submission_deadline_hours', 24));
        $now = now();
        $windowEnd = $now->copy()->addHours($windowHours);

        $challenges = Challenge::query()
            ->where('status', ChallengeStatus::OPEN->value)
            ->whereNotNull('submission_deadline')
            ->where('submission_deadline', '>', $now)
            ->where('submission_deadline', '<=', $windowEnd)
            ->with(['enrolledCandidates', 'submissions:id,challenge_id,candidate_id'])
            ->get();

        $sent = 0;

        foreach ($challenges as $challenge) {
            $submittedCandidateIds = $challenge->submissions
                ->pluck('candidate_id')
                ->map(static fn (mixed $id): int => (int) $id)
                ->all();

            $deadlineStamp = (int) $challenge->submission_deadline->timestamp;

            foreach ($challenge->enrolledCandidates as $candidate) {
                if (in_array((int) $candidate->id, $submittedCandidateIds, true)) {
                    continue;
                }

                $reminderKey = "submission_deadline:{$challenge->id}:{$deadlineStamp}:user:{$candidate->id}";

                $dispatched = DB::transaction(function () use ($reminderKey, $challenge, $candidate, $now): bool {
                    $inserted = ScheduledReminderLog::query()->insertOrIgnore([
                        'reminder_key' => $reminderKey,
                        'reminder_type' => 'submission_deadline',
                        'context_key' => "challenge:{$challenge->id}",
                        'user_id' => $candidate->id,
                        'sent_at' => $now,
                        'created_at' => $now,
                        'updated_at' => $now,
                    ]);

                    if ($inserted === 0) {
                        return false;
                    }

                    $candidate->notify(new SubmissionDeadlineReminder($challenge));

                    return true;
                });

                if ($dispatched) {
                    $sent++;
                }
            }
        }

        return $sent;
    }

    private function dispatchAppealDeadlineReminders(): int
    {
        $windowHours = max(1, (int) config('scorebench.reminders.appeal_deadline_hours', 12));
        $now = now();
        $windowEnd = $now->copy()->addHours($windowHours);

        $submissions = Submission::query()
            ->where('homologation_status', HomologationStatus::REJECTED->value)
            ->where('homologation_appeal_allowed', true)
            ->where(static function ($query): void {
                $query->whereNull('homologation_appeal_status')
                    ->orWhere('homologation_appeal_status', HomologationAppealStatus::NONE->value);
            })
            ->whereNotNull('homologation_appeal_deadline')
            ->where('homologation_appeal_deadline', '>', $now)
            ->where('homologation_appeal_deadline', '<=', $windowEnd)
            ->whereHas('challenge', static function ($query): void {
                $query->whereIn('status', [ChallengeStatus::OPEN->value, ChallengeStatus::EVALUATING->value]);
            })
            ->with(['challenge', 'candidate'])
            ->get();

        $sent = 0;

        foreach ($submissions as $submission) {
            if (! $submission->candidate instanceof User) {
                continue;
            }

            $deadlineStamp = (int) $submission->homologation_appeal_deadline->timestamp;
            $reminderKey = "appeal_deadline:{$submission->id}:{$deadlineStamp}:user:{$submission->candidate_id}";

            $dispatched = DB::transaction(function () use ($reminderKey, $submission, $now): bool {
                $inserted = ScheduledReminderLog::query()->insertOrIgnore([
                    'reminder_key' => $reminderKey,
                    'reminder_type' => 'appeal_deadline',
                    'context_key' => "submission:{$submission->id}",
                    'user_id' => $submission->candidate_id,
                    'sent_at' => $now,
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);

                if ($inserted === 0) {
                    return false;
                }

                $submission->candidate->notify(new AppealDeadlineReminder($submission));

                return true;
            });

            if ($dispatched) {
                $sent++;
            }
        }

        return $sent;
    }

    private function dispatchPendingEvaluationReminders(): int
    {
        $afterHours = max(1, (int) config('scorebench.reminders.pending_evaluation_after_hours', 48));
        $repeatHours = max(1, (int) config('scorebench.reminders.pending_evaluation_repeat_hours', 48));
        $now = now();
        $staleBefore = $now->copy()->subHours($afterHours);
        $cooldownSince = $now->copy()->subHours($repeatHours);

        $stalePairs = EvaluationAssignment::query()
            ->select('challenge_id', 'evaluator_id')
            ->where('status', AssignmentStatus::PENDING->value)
            ->where('created_at', '<=', $staleBefore)
            ->whereHas('challenge', static function ($query): void {
                $query->where('status', ChallengeStatus::EVALUATING->value);
            })
            ->groupBy('challenge_id', 'evaluator_id')
            ->get();

        if ($stalePairs->isEmpty()) {
            return 0;
        }

        $challenges = Challenge::query()
            ->whereIn('id', $stalePairs->pluck('challenge_id')->unique()->all())
            ->get()
            ->keyBy('id');

        $evaluators = User::query()
            ->whereIn('id', $stalePairs->pluck('evaluator_id')->unique()->all())
            ->get()
            ->keyBy('id');

        $sent = 0;

        foreach ($stalePairs as $pair) {
            $challenge = $challenges->get((int) $pair->challenge_id);
            $evaluator = $evaluators->get((int) $pair->evaluator_id);

            if (! $challenge instanceof Challenge || ! $evaluator instanceof User) {
                continue;
            }

            $contextKey = "challenge:{$challenge->id}";

            $recentlyReminded = ScheduledReminderLog::query()
                ->where('reminder_type', 'pending_evaluations')
                ->where('context_key', $contextKey)
                ->where('user_id', $evaluator->id)
                ->where('sent_at', '>', $cooldownSince)
                ->exists();

            if ($recentlyReminded) {
                continue;
            }

            $pendingCount = EvaluationAssignment::query()
                ->where('challenge_id', $challenge->id)
                ->where('evaluator_id', $evaluator->id)
                ->where('status', AssignmentStatus::PENDING->value)
                ->count();

            if ($pendingCount === 0) {
                continue;
            }

            $reminderKey = "pending_evaluations:{$contextKey}:user:{$evaluator->id}:{$now->format('YmdHi')}";

            $dispatched = DB::transaction(function () use ($reminderKey, $contextKey, $challenge, $evaluator, $pendingCount, $now): bool {
                $inserted = ScheduledReminderLog::query()->insertOrIgnore([
                    'reminder_key' => $reminderKey,
                    'reminder_type' => 'pending_evaluations',
                    'context_key' => $contextKey,
                    'user_id' => $evaluator->id,
                    'sent_at' => $now,
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);

                if ($inserted === 0) {
                    return false;
                }

                $evaluator->notify(new PendingEvaluationsReminder($challenge, $pendingCount));

                return true;
            });

            if ($dispatched) {
                $sent++;
            }
        }

        return $sent;
    }
}
