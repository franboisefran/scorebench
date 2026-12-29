<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Actions\Invitations\AcceptEvaluatorInvitationAction;
use App\Actions\Invitations\DeclineEvaluatorInvitationAction;
use App\Actions\Invitations\InviteEvaluatorAction;
use App\Domain\Evaluation\Exceptions\InvitationException;
use App\Enums\ChallengeAuditEvent;
use App\Enums\ChallengeStatus;
use App\Enums\InvitationStatus;
use App\Models\Challenge;
use App\Models\EvaluatorInvitation;
use App\Models\User;
use App\Support\ChallengeAuditLogger;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class EvaluatorInvitationController extends Controller
{
    public function store(
        Request $request,
        Challenge $challenge,
        InviteEvaluatorAction $inviteEvaluator,
    ): RedirectResponse {
        Gate::authorize('manageEvaluators', $challenge);

        $validated = $request->validate([
            'evaluator_id' => ['nullable', 'integer', 'exists:users,id'],
            'name' => ['nullable', 'string', 'max:255'],
            'email' => ['required_without:evaluator_id', 'nullable', 'string', 'email', 'max:255'],
            'expires_in_days' => ['nullable', 'integer', 'min:1', 'max:30'],
        ]);

        $email = (string) ($validated['email'] ?? '');
        $name = $validated['name'] ?? null;

        if (! empty($validated['evaluator_id'])) {
            $evaluator = User::query()->findOrFail((int) $validated['evaluator_id']);
            $email = $evaluator->email;
            $name = $evaluator->name;
        }

        try {
            $inviteEvaluator->execute(
                inviter: $request->user(),
                challenge: $challenge,
                email: $email,
                name: $name,
                expiresInDays: isset($validated['expires_in_days']) ? (int) $validated['expires_in_days'] : null,
            );
        } catch (InvitationException $exception) {
            throw ValidationException::withMessages(['invitation_email' => $exception->getMessage()]);
        }

        return to_route('challenges.show', $challenge);
    }

    public function revoke(
        Request $request,
        Challenge $challenge,
        EvaluatorInvitation $invitation,
        ChallengeAuditLogger $auditLogger,
    ): RedirectResponse {
        Gate::authorize('manageEvaluators', $challenge);

        abort_unless($invitation->challenge_id === $challenge->id, 404);

        if ($invitation->status === InvitationStatus::PENDING) {
            $invitation->update([
                'status' => InvitationStatus::REVOKED,
                'responded_at' => now(),
            ]);

            $auditLogger->log(
                challenge: $challenge,
                event: ChallengeAuditEvent::INVITATION_REVOKED,
                summary: "Convite de banca para {$invitation->email} cancelado",
                actor: $request->user(),
                metadata: [
                    'email' => $invitation->email,
                ],
            );
        }

        return to_route('challenges.show', $challenge);
    }

    public function acceptAuthenticated(
        Request $request,
        EvaluatorInvitation $invitation,
        AcceptEvaluatorInvitationAction $acceptInvitation,
    ): RedirectResponse {
        $user = $request->user();

        abort_unless(
            $user !== null
            && $user->isEvaluator()
            && Str::lower($user->email) === Str::lower($invitation->email),
            403,
        );

        try {
            $acceptInvitation->executeForInvitation($invitation);
        } catch (InvitationException $exception) {
            throw ValidationException::withMessages(['invitation' => $exception->getMessage()]);
        }

        return back();
    }

    public function declineAuthenticated(
        Request $request,
        EvaluatorInvitation $invitation,
        DeclineEvaluatorInvitationAction $declineInvitation,
    ): RedirectResponse {
        $user = $request->user();

        abort_unless(
            $user !== null
            && $user->isEvaluator()
            && Str::lower($user->email) === Str::lower($invitation->email),
            403,
        );

        $validated = $request->validate([
            'decline_reason' => ['nullable', 'string', 'max:1000'],
        ]);

        try {
            $declineInvitation->executeForInvitation(
                invitation: $invitation,
                reason: $validated['decline_reason'] ?? null,
            );
        } catch (InvitationException $exception) {
            throw ValidationException::withMessages(['invitation' => $exception->getMessage()]);
        }

        return back();
    }

    public function show(Request $request, string $token): Response
    {
        $invitation = EvaluatorInvitation::query()
            ->with([
                'challenge:id,title,slug,description,track,status',
                'inviter:id,name',
            ])
            ->where('token_hash', hash('sha256', $token))
            ->first();

        if ($invitation === null || $invitation->challenge === null) {
            return Inertia::render('invitations/show', [
                'token' => $token,
                'state' => 'not_found',
                'invitation' => null,
                'userExists' => false,
            ]);
        }

        $state = match (true) {
            $invitation->status === InvitationStatus::ACCEPTED => 'accepted',
            $invitation->status === InvitationStatus::DECLINED => 'declined',
            $invitation->status === InvitationStatus::REVOKED => 'revoked',
            $invitation->isExpired() => 'expired',
            $invitation->challenge->status === ChallengeStatus::CLOSED => 'challenge_closed',
            default => 'pending',
        };

        $existingUser = User::query()
            ->whereRaw('LOWER(email) = ?', [Str::lower($invitation->email)])
            ->first();

        return Inertia::render('invitations/show', [
            'token' => $token,
            'state' => $state,
            'userExists' => $existingUser !== null,
            'invitation' => [
                'name' => $invitation->name,
                'email' => $invitation->email,
                'status' => $invitation->status->value,
                'status_label' => $invitation->status->label(),
                'decline_reason' => $invitation->decline_reason,
                'expires_at' => $invitation->expires_at->toIso8601String(),
                'inviter_name' => $invitation->inviter?->name ?? 'Organização',
                'challenge' => [
                    'title' => $invitation->challenge->title,
                    'slug' => $invitation->challenge->slug,
                    'description' => $invitation->challenge->description,
                    'track' => $invitation->challenge->track,
                ],
            ],
        ]);
    }

    public function accept(
        Request $request,
        string $token,
        AcceptEvaluatorInvitationAction $acceptInvitation,
    ): RedirectResponse {
        $invitation = EvaluatorInvitation::query()
            ->where('token_hash', hash('sha256', $token))
            ->first();

        $userExists = $invitation !== null
            && User::query()
                ->whereRaw('LOWER(email) = ?', [Str::lower($invitation->email)])
                ->exists();

        $validated = $userExists
            ? []
            : $request->validate([
                'name' => ['required', 'string', 'max:255'],
                'password' => ['required', 'string', 'confirmed', Password::defaults()],
            ]);

        try {
            $result = $acceptInvitation->execute(
                plainToken: $token,
                name: $validated['name'] ?? null,
                password: $validated['password'] ?? null,
            );
        } catch (InvitationException $exception) {
            throw ValidationException::withMessages(['invitation' => $exception->getMessage()]);
        }

        if ($result['createdNewUser']) {
            Auth::login($result['user']);
            $request->session()->regenerate();

            return to_route('challenges.show', $result['invitation']->challenge);
        }

        if ($request->user()?->id === $result['user']->id) {
            return to_route('challenges.show', $result['invitation']->challenge);
        }

        return to_route('login')->with(
            'status',
            'Convite aceito! Faça login com sua conta de avaliador para acessar o desafio',
        );
    }

    public function decline(
        Request $request,
        string $token,
        DeclineEvaluatorInvitationAction $declineInvitation,
    ): RedirectResponse {
        $validated = $request->validate([
            'decline_reason' => ['nullable', 'string', 'max:1000'],
        ]);

        try {
            $declineInvitation->execute(
                plainToken: $token,
                reason: $validated['decline_reason'] ?? null,
            );
        } catch (InvitationException $exception) {
            throw ValidationException::withMessages(['invitation' => $exception->getMessage()]);
        }

        return to_route('invitations.show', $token);
    }
}
