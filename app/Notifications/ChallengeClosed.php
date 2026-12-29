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

class ChallengeClosed extends Notification implements ShouldQueue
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
        if ($notifiable instanceof User && ! $notifiable->wantsEmailFor(NotificationPreferences::CATEGORY_CHALLENGE_RESULTS)) {
            return ['database'];
        }

        return ['database', 'mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $actionUrl = route('challenges.show', $this->challenge);
        $closedAt = ($this->challenge->closed_at ?? now())
            ->timezone('America/Sao_Paulo')
            ->format('d/m/Y \à\s H:i');

        $title = "Desafio encerrado — {$this->challenge->title}";

        return (new MailMessage)
            ->subject($title)
            ->view('emails.scorebench-notification', [
                'kicker' => 'SCOREBENCH // RESULTADO FINAL',
                'headerBg' => '#facc15',
                'title' => $title,
                'recipientName' => $notifiable->name ?? null,
                'intro' => "O desafio \"{$this->challenge->title}\" foi oficialmente encerrado - o ranking final e os certificados elegíveis já estão disponíveis na plataforma",
                'highlightLabel' => $this->challenge->closure_reason ? 'Observação de encerramento' : null,
                'highlightText' => $this->challenge->closure_reason,
                'highlightBg' => '#fef3c7',
                'details' => [
                    ['label' => 'Desafio', 'value' => $this->challenge->title],
                    ['label' => 'Encerrado em', 'value' => $closedAt],
                ],
                'actionLabel' => 'Ver ranking e certificados',
                'actionUrl' => $actionUrl,
                'footerNote' => 'Notificação automática de encerramento do desafio',
            ]);
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(object $notifiable): array
    {
        return [
            'type' => 'challenge_closed',
            'title' => "Desafio encerrado — {$this->challenge->title}",
            'message' => $this->challenge->closure_reason
                ? "Encerrado: {$this->challenge->closure_reason}"
                : 'O ranking oficial e os certificados elegíveis já estão disponíveis',
            'challenge_id' => $this->challenge->id,
            'challenge_slug' => $this->challenge->slug,
            'url' => route('challenges.show', $this->challenge),
        ];
    }
}
