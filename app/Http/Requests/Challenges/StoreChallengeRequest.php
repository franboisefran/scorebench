<?php

declare(strict_types=1);

namespace App\Http\Requests\Challenges;

use App\Enums\ChallengeStatus;
use App\Models\Challenge;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreChallengeRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->can('create', Challenge::class) ?? false;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'title' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:5000'],
            'formula' => ['required', 'string', 'max:500'],
            'evaluators_per_submission' => ['required', 'integer', 'min:1', 'max:20'],
            'status' => ['sometimes', Rule::in([ChallengeStatus::DRAFT->value, ChallengeStatus::OPEN->value])],
            'criteria' => ['required', 'array', 'min:1'],
            'criteria.*.name' => ['required', 'string', 'max:120'],
            'criteria.*.key' => ['required', 'string', 'max:64', 'regex:/^[a-zA-Z_][a-zA-Z0-9_]*$/'],
            'criteria.*.min_score' => ['required', 'numeric'],
            'criteria.*.max_score' => ['required', 'numeric'],
            'criteria.*.sort_order' => ['nullable', 'integer', 'min:0'],
            'evaluator_ids' => ['sometimes', 'array'],
            'evaluator_ids.*' => ['integer', 'exists:users,id'],
        ];
    }
}
