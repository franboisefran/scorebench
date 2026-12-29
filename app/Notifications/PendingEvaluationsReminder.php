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

class PendingEvaluationsReminder extends Notification implements ShouldQueue
{
    use Queueable, SerializesModels;

    public int $tries = 3;

    /**
     * @var list<int>
     */
    public array $backoff = [10, 30, 60];

    public function __construct(
        public Challenge $challenge,
        public int $pendingCount,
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
        $actionUrl = route('evaluations.index');
        $countLabel = $this->pendingCount === 1
            ? '1 avaliação pendente'
            : "{$this->pendingCount} avaliações pendentes";

        $title = "Avaliações pendentes — {$this->challenge->title}";

        return (new MailMessage)
            ->subject($title)
            ->view('emails.scorebench-notification', [
                'kicker' => 'SCOREBENCH // LEMBRETE DA BANCA',
                'headerBg' => '#bae6fd',
                'title' => $title,
                'recipientName' => $notifiable->name ?? null,
                'intro' => "Você ainda possui {$countLabel} aguardando lançamento de notas no desafio \"{$this->challenge->title}\"",
                'highlightLabel' => $this->challenge->blind_review ? 'Avaliação cega ativa' : null,
                'highlightText' => $this->challenge->blind_review
                    ? 'A identidade dos candidatos permanece oculta até o encerramento oficial do desafio'
                    : null,
                'highlightBg' => '#f0f9ff',
                'details' => [
                    ['label' => 'Desafio', 'value' => $this->challenge->title],
                    ['label' => 'Pendências na sua fila', 'value' => (string) $this->pendingCount],
                ],
                'actionLabel' => 'Abrir fila de avaliações',
                'actionUrl' => $actionUrl,
                'footerNote' => 'Lembrete automático de avaliações pendentes',
            ]);
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(object $notifiable): array
    {
        $countLabel = $this->pendingCount === 1
            ? '1 avaliação pendente'
            : "{$this->pendingCount} avaliações pendentes";

        return [
            'type' => 'pending_evaluations_reminder',
            'title' => "Avaliações pendentes — {$this->challenge->title}",
            'message' => "Você possui {$countLabel} aguardando lançamento de notas",
            'challenge_id' => $this->challenge->id,
            'challenge_slug' => $this->challenge->slug,
            'pending_count' => $this->pendingCount,
            'url' => route('evaluations.index'),
        ];
    }
}
