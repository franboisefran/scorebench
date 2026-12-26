<?php

declare(strict_types=1);

namespace App\Http\Requests\Challenges;

use App\Enums\ChallengeDifficulty;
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
        $merged = [];

        if (is_array($this->input('allowed_languages'))) {
            $merged['allowed_languages'] = array_values(array_unique(array_filter(
                array_map(static fn (mixed $item): string => trim((string) $item), $this->input('allowed_languages')),
                static fn (string $item): bool => $item !== '',
            )));
        }

        if (is_array($this->input('external_invitations'))) {
            $merged['external_invitations'] = array_values(array_filter(
                array_map(static function (mixed $item): array {
                    if (! is_array($item)) {
                        return ['name' => null, 'email' => ''];
                    }

                    $name = isset($item['name']) ? trim((string) $item['name']) : '';
                    $email = isset($item['email']) ? trim((string) $item['email']) : '';

                    return [
                        'name' => $name !== '' ? $name : null,
                        'email' => $email,
                    ];
                }, $this->input('external_invitations')),
                static fn (array $item): bool => $item['email'] !== '' || $item['name'] !== null,
            ));
        }

        if ($merged !== []) {
            $this->merge($merged);
        }
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $blindReview = $this->boolean('blind_review');

        return [
            'title' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:5000'],
            'track' => ['nullable', 'string', 'max:60'],
            'difficulty' => ['nullable', Rule::enum(ChallengeDifficulty::class)],
            'allowed_languages' => ['nullable', 'array', 'max:15'],
            'allowed_languages.*' => ['string', 'max:40'],
            'submission_format' => $blindReview
                ? ['required', Rule::in([SubmissionFormat::ARCHIVE->value])]
                : ['sometimes', Rule::enum(SubmissionFormat::class)],
            'submission_deadline' => ['nullable', 'date', 'after:now', 'before_or_equal:2099-12-31 23:59:59'],
            'invitation_deadline' => ['nullable', 'date', 'after:now', 'before_or_equal:2099-12-31 23:59:59'],
            'starter_url' => ['nullable', 'url:http,https', 'max:2048'],
            'briefing' => [
                'nullable',
                'file',
                'extensions:pdf,md',
                'mimetypes:application/pdf,text/plain,text/markdown',
                'max:10240',
            ],
            'formula' => ['required', 'string', 'max:500'],
            'passing_score' => ['nullable', 'numeric', 'min:0', 'max:10000'],
            'blind_review' => ['sometimes', 'boolean'],
            'divergence_threshold' => ['nullable', 'numeric', 'gt:0', 'max:10000'],
            'evaluators_per_submission' => ['required', 'integer', 'min:1', 'max:20'],
            'criteria' => ['required', 'array', 'min:1'],
            'criteria.*.name' => ['required', 'string', 'max:120'],
            'criteria.*.key' => ['required', 'string', 'max:64', 'regex:/^[a-zA-Z_][a-zA-Z0-9_]*$/'],
            'criteria.*.min_score' => ['required', 'numeric', 'min:0', 'max:1000'],
            'criteria.*.max_score' => ['required', 'numeric', 'min:0', 'max:1000'],
            'criteria.*.sort_order' => ['nullable', 'integer', 'min:0'],
            'evaluator_ids' => ['sometimes', 'array'],
            'evaluator_ids.*' => ['integer', 'exists:users,id'],
            'external_invitations' => ['sometimes', 'array', 'max:30'],
            'external_invitations.*.name' => ['nullable', 'string', 'max:255'],
            'external_invitations.*.email' => ['required', 'string', 'email', 'max:255'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'submission_format.required' => 'Desafios com avaliação cega exigem entrega exclusiva em arquivo .zip',
            'submission_format.in' => 'Desafios com avaliação cega exigem entrega exclusiva em arquivo .zip para preservar o anonimato do candidato',
        ];
    }
}
