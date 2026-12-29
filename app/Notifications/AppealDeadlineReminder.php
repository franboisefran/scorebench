<?php

declare(strict_types=1);

namespace App\Notifications;

use App\Models\Submission;
use App\Models\User;
use App\Support\NotificationPreferences;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;
use Illuminate\Queue\SerializesModels;

class AppealDeadlineReminder extends Notification implements ShouldQueue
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
        if ($notifiable instanceof User && ! $notifiable->wantsEmailFor(NotificationPreferences::CATEGORY_REMINDERS)) {
            return ['database'];
        }

        return ['database', 'mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $this->submission->loadMissing('challenge');

        $challenge = $this->submission->challenge;
        $actionUrl = route('challenges.show', $challenge);
        $deadline = $this->submission->homologation_appeal_deadline
            ?->timezone('America/Sao_Paulo')
            ->format('d/m/Y \à\s H:i');

        $title = "Prazo de recurso se encerrando — {$challenge->title}";

        $resubmissionHint = $this->submission->homologation_allow_resubmission
            ? 'Este indeferimento permite enviar recurso com reenvio da submissão'
            : 'Este indeferimento permite interpor recurso justificativo';

        return (new MailMessage)
            ->subject($title)
            ->view('emails.scorebench-notification', [
                'kicker' => 'SCOREBENCH // PRAZO DE RECURSO',
                'headerBg' => '#fdba74',
                'title' => $title,
                'recipientName' => $notifiable->name ?? null,
                'intro' => "A janela para interpor recurso sobre o indeferimento da submissão \"{$this->submission->title}\" está próxima do encerramento",
                'highlightLabel' => 'Atenção ao prazo',
                'highlightText' => ($deadline !== null ? "Prazo limite: {$deadline} (horário de Brasília) " : '').$resubmissionHint,
                'highlightBg' => '#fff7ed',
                'details' => [
                    ['label' => 'Desafio', 'value' => $challenge->title],
                    ['label' => 'Submissão', 'value' => $this->submission->title],
                    ['label' => 'Limite do recurso', 'value' => $deadline ?? 'Em breve'],
                ],
                'actionLabel' => 'Acessar recurso no desafio',
                'actionUrl' => $actionUrl,
                'footerNote' => 'Lembrete automático de prazo de recurso',
            ]);
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(object $notifiable): array
    {
        $this->submission->loadMissing('challenge');

        $challenge = $this->submission->challenge;
        $deadline = $this->submission->homologation_appeal_deadline
            ?->timezone('America/Sao_Paulo')
            ->format('d/m/Y \à\s H:i');

        return [
            'type' => 'appeal_deadline_reminder',
            'title' => "Prazo de recurso se encerrando — {$challenge->title}",
            'message' => $deadline !== null
                ? "O prazo para interpor recurso em \"{$this->submission->title}\" termina em {$deadline}"
                : "O prazo para interpor recurso em \"{$this->submission->title}\" está próximo do fim",
            'challenge_id' => $challenge->id,
            'challenge_slug' => $challenge->slug,
            'submission_id' => $this->submission->id,
            'url' => route('challenges.show', $challenge),
        ];
    }
}
