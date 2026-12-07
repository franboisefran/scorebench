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
        return [
            'status' => ['required', Rule::enum(ChallengeStatus::class)],
        ];
    }
}
