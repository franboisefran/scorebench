<?php

declare(strict_types=1);

namespace App\Http\Requests\Challenges;

use App\Models\Challenge;
use Illuminate\Foundation\Http\FormRequest;

class DeleteChallengeRequest extends FormRequest
{
    public function authorize(): bool
    {
        $challenge = $this->route('challenge');

        return $challenge instanceof Challenge
            && ($this->user()?->can('delete', $challenge) ?? false);
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'confirmation_slug' => ['nullable', 'string', 'max:255'],
        ];
    }
}
