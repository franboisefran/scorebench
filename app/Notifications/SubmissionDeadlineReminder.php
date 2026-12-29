<?php

declare(strict_types=1);

namespace App\Notifications;

use App\Models\Challenge;
use App\Models\User;
use App\Support\NotificationPreferences;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;
use Illuminate\Queue\SerializesModels;

class SubmissionDeadlineReminder extends Notification implements ShouldQueue
{
    use Queueable, SerializesModels;

    public int $tries = 3;

    /**
     * @var list<int>
     */
    public array $backoff = [10, 30, 60];

    public function __construct(
        public Challenge $challenge,
    ) {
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
        $actionUrl = route('challenges.show', $this->challenge);
        $deadline = $this->challenge->submission_deadline
            ?->timezone('America/Sao_Paulo')
            ->format('d/m/Y \à\s H:i');

        $title = "Prazo de submissão próximo — {$this->challenge->title}";

        return (new MailMessage)
            ->subject($title)
            ->view('emails.scorebench-notification', [
                'kicker' => 'SCOREBENCH // LEMBRETE DE PRAZO',
                'headerBg' => '#fdba74',
                'title' => $title,
                'recipientName' => $notifiable->name ?? null,
                'intro' => "Você está inscrito(a) no desafio \"{$this->challenge->title}\", mas ainda não registrou sua submissão",
                'highlightLabel' => 'Prazo final de entrega',
                'highlightText' => $deadline !== null
                    ? "Envie sua solução até {$deadline} (horário de Brasília) para participar da homologação"
                    : 'Envie sua solução antes do encerramento do prazo',
                'highlightBg' => '#fff7ed',
                'details' => [
                    ['label' => 'Desafio', 'value' => $this->challenge->title],
                    ['label' => 'Encerramento das entregas', 'value' => $deadline ?? 'Em breve'],
                ],
                'actionLabel' => 'Enviar submissão agora',
                'actionUrl' => $actionUrl,
                'footerNote' => 'Lembrete automático de prazo de submissão',
            ]);
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(object $notifiable): array
    {
        $deadline = $this->challenge->submission_deadline
            ?->timezone('America/Sao_Paulo')
            ->format('d/m/Y \à\s H:i');

        return [
            'type' => 'submission_deadline_reminder',
            'title' => "Prazo de submissão próximo — {$this->challenge->title}",
            'message' => $deadline !== null
                ? "Sua entrega ainda não foi enviada. O prazo encerra em {$deadline}"
                : 'Sua entrega ainda não foi enviada e o prazo está se encerrando',
            'challenge_id' => $this->challenge->id,
            'challenge_slug' => $this->challenge->slug,
            'url' => route('challenges.show', $this->challenge),
        ];
    }
}
