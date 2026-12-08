<?php

declare(strict_types=1);

namespace App\Http\Requests\Challenges;

use App\Enums\ChallengeDifficulty;
use App\Enums\ChallengeStatus;
use App\Enums\SubmissionFormat;
use App\Models\Challenge;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreChallengeRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->can('create', Challenge::class) ?? false;
    }

    protected function prepareForValidation(): void
    {
        if (is_array($this->input('allowed_languages'))) {
            $languages = array_values(array_unique(array_filter(
                array_map(static fn (mixed $item): string => trim((string) $item), $this->input('allowed_languages')),
                static fn (string $item): bool => $item !== '',
            )));

            $this->merge(['allowed_languages' => $languages]);
        }
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'title' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:5000'],
            'track' => ['nullable', 'string', 'max:60'],
            'difficulty' => ['nullable', Rule::enum(ChallengeDifficulty::class)],
            'allowed_languages' => ['nullable', 'array', 'max:15'],
            'allowed_languages.*' => ['string', 'max:40'],
            'submission_format' => ['sometimes', Rule::enum(SubmissionFormat::class)],
            'submission_deadline' => ['nullable', 'date', 'after:now'],
            'starter_url' => ['nullable', 'url:http,https', 'max:2048'],
            'briefing' => [
                'nullable',
                'file',
                'extensions:pdf,md',
                'mimetypes:application/pdf,text/plain,text/markdown',
                'max:10240',
            ],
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
