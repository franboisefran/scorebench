<?php

declare(strict_types=1);

namespace App\Http\Requests\Challenges;

use App\Enums\ChallengeDifficulty;
use App\Enums\ChallengeStatus;
use App\Enums\SubmissionFormat;
use App\Models\Challenge;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateChallengeRequest extends FormRequest
{
    public function authorize(): bool
    {
        $challenge = $this->route('challenge');

        return $challenge instanceof Challenge
            && $challenge->status !== ChallengeStatus::CLOSED
            && ($this->user()?->can('update', $challenge) ?? false);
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
        $challenge = $this->route('challenge');
        $isDraft = $challenge instanceof Challenge && $challenge->status === ChallengeStatus::DRAFT;
        $effectiveBlindReview = $isDraft && $this->has('blind_review')
            ? $this->boolean('blind_review')
            : ($challenge instanceof Challenge && $challenge->blind_review);

        $rules = [
            'title' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:5000'],
            'track' => ['nullable', 'string', 'max:60'],
            'difficulty' => ['nullable', Rule::enum(ChallengeDifficulty::class)],
            'allowed_languages' => ['nullable', 'array', 'max:15'],
            'allowed_languages.*' => ['string', 'max:40'],
            'submission_format' => $effectiveBlindReview
                ? ['required', Rule::in([SubmissionFormat::ARCHIVE->value])]
                : ['required', Rule::enum(SubmissionFormat::class)],
            'submission_deadline' => ['nullable', 'date', 'after_or_equal:2020-01-01 00:00:00', 'before_or_equal:2099-12-31 23:59:59'],
            'invitation_deadline' => ['nullable', 'date', 'after_or_equal:2020-01-01 00:00:00', 'before_or_equal:2099-12-31 23:59:59'],
            'starter_url' => ['nullable', 'url:http,https', 'max:2048'],
            'briefing' => [
                'nullable',
                'file',
                'extensions:pdf,md',
                'mimetypes:application/pdf,text/plain,text/markdown',
                'max:10240',
            ],
            'remove_briefing' => ['sometimes', 'boolean'],
            'divergence_threshold' => ['nullable', 'numeric', 'gt:0', 'max:10000'],
            'evaluators_per_submission' => ['required', 'integer', 'min:1', 'max:20'],
            'amendment_reason' => ['nullable', 'string', 'max:2000'],
        ];

        if ($isDraft) {
            $rules['formula'] = ['required', 'string', 'max:500'];
            $rules['passing_score'] = ['nullable', 'numeric', 'min:0', 'max:10000'];
            $rules['blind_review'] = ['sometimes', 'boolean'];
            $rules['criteria'] = ['required', 'array', 'min:1'];
            $rules['criteria.*.name'] = ['required', 'string', 'max:120'];
            $rules['criteria.*.key'] = ['required', 'string', 'max:64', 'regex:/^[a-zA-Z_][a-zA-Z0-9_]*$/'];
            $rules['criteria.*.min_score'] = ['required', 'numeric', 'min:0', 'max:1000'];
            $rules['criteria.*.max_score'] = ['required', 'numeric', 'min:0', 'max:1000'];
            $rules['criteria.*.sort_order'] = ['nullable', 'integer', 'min:0'];
        }

        return $rules;
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'submission_format.in' => 'Desafios com avaliação cega exigem entrega exclusiva em arquivo .zip para preservar o anonimato do candidato',
        ];
    }
}
