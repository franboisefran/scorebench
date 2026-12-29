<?php

declare(strict_types=1);

namespace App\Notifications;

use App\Enums\HomologationAppealStatus;
use App\Models\Submission;
use App\Models\User;
use App\Support\NotificationPreferences;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;
use Illuminate\Queue\SerializesModels;

class HomologationAppealResolved extends Notification implements ShouldQueue
{
    use Queueable, SerializesModels;

    public int $tries = 3;

    /**
     * @var list<int>
     */
    public array $backoff = [10, 30, 60];

    public function __construct(
        public Submission $submission,
    ) {
        $this->submission->loadMissing('challenge');
        $this->afterCommit();
    }

    /**
     * @return list<string>
     */
    public function via(object $notifiable): array
    {
        if ($notifiable instanceof User && ! $notifiable->wantsEmailFor(NotificationPreferences::CATEGORY_HOMOLOGATION)) {
            return ['database'];
        }

        return ['database', 'mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $this->submission->loadMissing('challenge');

        $challenge = $this->submission->challenge;
        $granted = $this->submission->homologation_appeal_status === HomologationAppealStatus::GRANTED;
        $actionUrl = route('challenges.show', $challenge);

        $title = $granted
            ? "Recurso deferido — {$challenge->title}"
            : "Recurso indeferido — {$challenge->title}";

        return (new MailMessage)
            ->subject($title)
            ->view('emails.scorebench-notification', [
                'kicker' => $granted ? 'SCOREBENCH // RECURSO DEFERIDO' : 'SCOREBENCH // RECURSO INDEFERIDO',
                'headerBg' => $granted ? '#86efac' : '#fda4af',
                'title' => $title,
                'recipientName' => $notifiable->name ?? null,
                'intro' => $granted
                    ? "Seu recurso referente à submissão \"{$this->submission->title}\" foi deferido e a entrega está homologada"
                    : "Seu recurso referente à submissão \"{$this->submission->title}\" foi analisado e indeferido pela coordenação",
                'highlightLabel' => 'Parecer da coordenação',
                'highlightText' => $this->submission->homologation_appeal_decision_notes,
                'highlightBg' => $granted ? '#ecfdf5' : '#fff1f2',
                'details' => [
                    ['label' => 'Desafio', 'value' => $challenge->title],
                    ['label' => 'Submissão', 'value' => $this->submission->title],
                    ['label' => 'Decisão do recurso', 'value' => $granted ? 'Deferido' : 'Indeferido'],
                ],
                'actionLabel' => 'Ver situação no desafio',
                'actionUrl' => $actionUrl,
                'footerNote' => 'Notificação automática de decisão de recurso',
            ]);
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(object $notifiable): array
    {
        $this->submission->loadMissing('challenge');

        $challenge = $this->submission->challenge;
        $granted = $this->submission->homologation_appeal_status === HomologationAppealStatus::GRANTED;

        $fallbackMessage = $granted
            ? "Seu recurso para \"{$this->submission->title}\" foi deferido e a submissão está homologada"
            : "Seu recurso para \"{$this->submission->title}\" foi indeferido";

        return [
            'type' => $granted ? 'appeal_granted' : 'appeal_denied',
            'title' => $granted
                ? "Recurso deferido — {$challenge->title}"
                : "Recurso indeferido — {$challenge->title}",
            'message' => $this->submission->homologation_appeal_decision_notes ?? $fallbackMessage,
            'challenge_id' => $challenge->id,
            'challenge_slug' => $challenge->slug,
            'submission_id' => $this->submission->id,
            'url' => route('challenges.show', $challenge),
        ];
    }
}
