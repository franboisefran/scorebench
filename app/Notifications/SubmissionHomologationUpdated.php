<?php

declare(strict_types=1);

namespace App\Notifications;

use App\Enums\HomologationStatus;
use App\Models\Submission;
use App\Models\User;
use App\Support\NotificationPreferences;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;
use Illuminate\Queue\SerializesModels;

class SubmissionHomologationUpdated extends Notification implements ShouldQueue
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
        $isApproved = $this->submission->homologation_status === HomologationStatus::APPROVED;
        $actionUrl = route('challenges.show', $challenge);

        $details = [
            ['label' => 'Desafio', 'value' => $challenge->title],
            ['label' => 'Submissão', 'value' => $this->submission->title],
            ['label' => 'Situação', 'value' => $this->submission->homologation_status->label()],
        ];

        if (! $isApproved) {
            if ($this->submission->homologation_appeal_allowed) {
                $deadline = $this->submission->homologation_appeal_deadline
                    ?->timezone('America/Sao_Paulo')
                    ->format('d/m/Y \à\s H:i');

                $appealText = $this->submission->homologation_allow_resubmission
                    ? 'Permitido recurso com possibilidade de reenvio'
                    : 'Permitido interpor recurso';

                if ($deadline !== null) {
                    $appealText .= " até {$deadline}";
                }

                $details[] = ['label' => 'Recurso', 'value' => $appealText];
            } else {
                $details[] = ['label' => 'Recurso', 'value' => 'Indeferimento definitivo (sem recurso)'];
            }
        }

        $title = $isApproved
            ? "Submissão homologada — {$challenge->title}"
            : "Submissão indeferida — {$challenge->title}";

        return (new MailMessage)
            ->subject($title)
            ->view('emails.scorebench-notification', [
                'kicker' => $isApproved ? 'SCOREBENCH // HOMOLOGAÇÃO APROVADA' : 'SCOREBENCH // SUBMISSÃO INDEFERIDA',
                'headerBg' => $isApproved ? '#86efac' : '#fda4af',
                'title' => $title,
                'recipientName' => $notifiable->name ?? null,
                'intro' => $isApproved
                    ? "Sua submissão \"{$this->submission->title}\" foi homologada e está apta para a etapa de avaliação técnica"
                    : "Sua submissão \"{$this->submission->title}\" foi indeferida na etapa de homologação",
                'highlightLabel' => $isApproved ? 'Observação da coordenação' : 'Motivo do indeferimento',
                'highlightText' => $this->submission->homologation_notes,
                'highlightBg' => $isApproved ? '#ecfdf5' : '#fff1f2',
                'details' => $details,
                'actionLabel' => $isApproved ? 'Acompanhar desafio' : 'Ver detalhes no desafio',
                'actionUrl' => $actionUrl,
                'footerNote' => 'Notificação automática de homologação',
            ]);
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(object $notifiable): array
    {
        $this->submission->loadMissing('challenge');

        $challenge = $this->submission->challenge;
        $isApproved = $this->submission->homologation_status === HomologationStatus::APPROVED;

        $message = $isApproved
            ? "Sua submissão \"{$this->submission->title}\" foi homologada e segue para avaliação."
            : ($this->submission->homologation_notes ?? "Sua submissão \"{$this->submission->title}\" foi indeferida.");

        return [
            'type' => $isApproved ? 'homologation_approved' : 'homologation_rejected',
            'title' => $isApproved
                ? "Submissão homologada — {$challenge->title}"
                : "Submissão indeferida — {$challenge->title}",
            'message' => $message,
            'challenge_id' => $challenge->id,
            'challenge_slug' => $challenge->slug,
            'submission_id' => $this->submission->id,
            'url' => route('challenges.show', $challenge),
        ];
    }
}
