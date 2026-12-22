<?php

declare(strict_types=1);

namespace App\Mail;

use App\Models\EvaluatorInvitation;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class EvaluatorInvitationMail extends Mailable
{
    use Queueable, SerializesModels;

    public readonly string $invitationUrl;

    public function __construct(
        public readonly EvaluatorInvitation $invitation,
        public readonly string $plainToken,
    ) {
        $this->invitation->loadMissing(['challenge', 'inviter']);
        $this->invitationUrl = route('invitations.show', ['token' => $plainToken]);
    }

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: "Convite para avaliar o desafio: {$this->invitation->challenge->title}",
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.evaluator-invitation',
        );
    }
}
