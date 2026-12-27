<?php

declare(strict_types=1);

namespace App\Notifications;

use App\Models\Challenge;
use App\Models\ChallengeAmendment;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class ChallengeAmendmentPublished extends Notification
{
    use Queueable;

    public function __construct(
        public readonly Challenge $challenge,
        public readonly ChallengeAmendment $amendment,
    ) {
        $this->amendment->loadMissing('author');
    }

    /**
     * @return list<string>
     */
    public function via(object $notifiable): array
    {
        return ['database', 'mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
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
