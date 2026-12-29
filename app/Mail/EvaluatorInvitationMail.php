<?php

declare(strict_types=1);

namespace App\Mail;

use App\Models\EvaluatorInvitation;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class EvaluatorInvitationMail extends Mailable implements ShouldQueue
{
    use Queueable, SerializesModels;

    public int $tries = 3;

    /**
     * @var list<int>
     */
    public array $backoff = [10, 30, 60];

    public string $invitationUrl;

    public function __construct(
        public EvaluatorInvitation $invitation,
        public string $plainToken,
    ) {
        $this->invitation->loadMissing(['challenge', 'inviter']);
        $this->invitationUrl = route('invitations.show', ['token' => $plainToken]);
        $this->afterCommit();
    }

    public function envelope(): Envelope
    {
        $this->invitation->loadMissing(['challenge', 'inviter']);

        return new Envelope(
            subject: "Convite para avaliar o desafio: {$this->invitation->challenge->title}",
        );
    }

    public function content(): Content
    {
        $this->invitation->loadMissing(['challenge', 'inviter']);

        return new Content(
            view: 'emails.evaluator-invitation',
        );
    }
}
