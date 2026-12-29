<?php

declare(strict_types=1);

namespace App\Notifications;

use App\Models\Challenge;
use App\Models\ChallengeAmendment;
use App\Models\User;
use App\Support\NotificationPreferences;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;
use Illuminate\Queue\SerializesModels;

class ChallengeAmendmentPublished extends Notification implements ShouldQueue
{
    use Queueable, SerializesModels;

    public int $tries = 3;

    /**
     * @var list<int>
     */
    public array $backoff = [10, 30, 60];

    public function __construct(
        public Challenge $challenge,
        public ChallengeAmendment $amendment,
    ) {
        $this->amendment->loadMissing('author');
        $this->afterCommit();
    }

    /**
     * @return list<string>
     */
    public function via(object $notifiable): array
    {
        if ($notifiable instanceof User && ! $notifiable->wantsEmailFor(NotificationPreferences::CATEGORY_AMENDMENTS)) {
            return ['database'];
        }

        return ['database', 'mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $this->amendment->loadMissing('author');

        $number = str_pad((string) $this->amendment->number, 2, '0', STR_PAD_LEFT);
        $challengeUrl = route('challenges.show', $this->challenge).'#retificacoes';

        return (new MailMessage)
            ->subject("Retificação nº {$number} — {$this->challenge->title}")
            ->view('emails.challenge-amendment', [
                'recipientName' => $notifiable->name ?? null,
                'challenge' => $this->challenge,
                'amendment' => $this->amendment,
                'amendmentNumber' => $number,
                'challengeUrl' => $challengeUrl,
            ]);
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(object $notifiable): array
    {
        $number = str_pad((string) $this->amendment->number, 2, '0', STR_PAD_LEFT);
        $changedLabels = array_map(
            static fn (array $change): string => (string) ($change['label'] ?? $change['field'] ?? ''),
            $this->amendment->changes ?? [],
        );

        return [
            'type' => 'challenge_amendment',
            'title' => "Retificação nº {$number} — {$this->challenge->title}",
            'message' => implode(', ', array_filter($changedLabels)).': '.$this->amendment->reason,
            'challenge_id' => $this->challenge->id,
            'challenge_slug' => $this->challenge->slug,
            'challenge_title' => $this->challenge->title,
            'amendment_id' => $this->amendment->id,
            'amendment_number' => $this->amendment->number,
            'reason' => $this->amendment->reason,
            'changes' => $this->amendment->changes ?? [],
            'url' => route('challenges.show', $this->challenge).'#retificacoes',
        ];
    }
}
