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

class EvaluationsAllocated extends Notification implements ShouldQueue
{
    use Queueable, SerializesModels;

    public int $tries = 3;

    /**
     * @var list<int>
     */
    public array $backoff = [10, 30, 60];

    public function __construct(
        public Challenge $challenge,
        public int $assignedCount,
    ) {
        $this->afterCommit();
    }

    /**
     * @return list<string>
     */
    public function via(object $notifiable): array
    {
        if ($notifiable instanceof User && ! $notifiable->wantsEmailFor(NotificationPreferences::CATEGORY_EVALUATIONS)) {
            return ['database'];
        }

        return ['database', 'mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $actionUrl = route('evaluations.index');
        $countLabel = $this->assignedCount === 1
            ? '1 nova submissão foi alocada'
            : "{$this->assignedCount} novas submissões foram alocadas";

        $title = "Novas avaliações alocadas — {$this->challenge->title}";

        $details = [
            ['label' => 'Desafio', 'value' => $this->challenge->title],
            ['label' => 'Quantidade alocada', 'value' => (string) $this->assignedCount],
            ['label' => 'Modalidade', 'value' => $this->challenge->blind_review ? 'Avaliação cega (Blind Review)' : 'Avaliação padrão'],
        ];

        return (new MailMessage)
            ->subject($title)
            ->view('emails.scorebench-notification', [
                'kicker' => 'SCOREBENCH // FILA DE AVALIAÇÕES',
                'headerBg' => '#bae6fd',
                'title' => $title,
                'recipientName' => $notifiable->name ?? null,
                'intro' => "{$countLabel} para a sua fila de avaliação no desafio \"{$this->challenge->title}\".",
                'highlightLabel' => $this->challenge->blind_review ? 'Avaliação cega ativa' : null,
                'highlightText' => $this->challenge->blind_review
                    ? 'A identidade dos candidatos permanece oculta até o encerramento oficial do desafio'
                    : null,
                'highlightBg' => '#f0f9ff',
                'details' => $details,
                'actionLabel' => 'Abrir fila de avaliações',
                'actionUrl' => $actionUrl,
                'footerNote' => 'Notificação automática de alocação da banca',
            ]);
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(object $notifiable): array
    {
        $countLabel = $this->assignedCount === 1
            ? '1 nova submissão alocada'
            : "{$this->assignedCount} novas submissões alocadas";

        return [
            'type' => 'evaluation_allocated',
            'title' => "Avaliações alocadas — {$this->challenge->title}",
            'message' => "{$countLabel} na sua fila de avaliação.",
            'challenge_id' => $this->challenge->id,
            'challenge_slug' => $this->challenge->slug,
            'assigned_count' => $this->assignedCount,
            'url' => route('evaluations.index'),
        ];
    }
}
