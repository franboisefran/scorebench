<?php

declare(strict_types=1);

namespace App\Http\Requests\Challenges;

use App\Enums\ChallengeStatus;
use App\Models\Challenge;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class TransitionChallengeStatusRequest extends FormRequest
{
    public function authorize(): bool
    {
        $challenge = $this->route('challenge');

        return $challenge instanceof Challenge
            && ($this->user()?->can('update', $challenge) ?? false);
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $challenge = $this->route('challenge');
        $isEarlyClosureFromOpen = $challenge instanceof Challenge
            && $challenge->status === ChallengeStatus::OPEN
            && $this->input('status') === ChallengeStatus::CLOSED->value;

        return [
            'status' => ['required', Rule::enum(ChallengeStatus::class)],
            'confirmation_slug' => $isEarlyClosureFromOpen
                ? ['required', 'string', Rule::in([$challenge->slug])]
                : ['nullable', 'string', 'max:255'],
            'closure_reason' => ['nullable', 'string', 'max:2000'],
            'closure_document' => [
                'nullable',
                'file',
                'extensions:pdf',
                'mimetypes:application/pdf',
                'max:10240',
            ],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'confirmation_slug.required' => 'Digite o identificador (slug) do desafio para confirmar o encerramento antecipado',
            'confirmation_slug.in' => 'O identificador digitado não corresponde ao slug deste desafio',
        ];
    }
}
