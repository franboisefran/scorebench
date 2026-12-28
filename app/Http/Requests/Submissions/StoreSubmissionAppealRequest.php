<?php

declare(strict_types=1);

namespace App\Http\Requests\Submissions;

use App\Enums\SubmissionFormat;
use App\Models\Submission;
use Illuminate\Foundation\Http\FormRequest;

class StoreSubmissionAppealRequest extends FormRequest
{
    public function authorize(): bool
    {
        $submission = $this->route('submission');

        return $submission instanceof Submission
            && ($this->user()?->can('appeal', $submission) ?? false);
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $submission = $this->route('submission');
        $allowsResubmission = $submission instanceof Submission && $submission->homologation_allow_resubmission;
        $challengeMeta = $submission instanceof Submission
            ? $submission->challenge()->first(['submission_format', 'blind_review'])
            : null;
        $isBlind = (bool) ($challengeMeta?->blind_review ?? false);
        $format = $challengeMeta?->submission_format ?? SubmissionFormat::BOTH;

        $rules = [
            'reason' => ['required', 'string', 'min:10', 'max:2000'],
        ];

        if ($allowsResubmission) {
            $rules['repository_url'] = ($isBlind || $format === SubmissionFormat::ARCHIVE)
                ? ['prohibited']
                : ['nullable', 'url:http,https', 'max:2048'];
            $rules['demo_url'] = $isBlind
                ? ['prohibited']
                : ['nullable', 'url:http,https', 'max:2048'];
            $rules['tech_stack'] = ['nullable', 'string', 'max:120'];
            $rules['notes'] = ['nullable', 'string', 'max:5000'];
            $rules['archive'] = $format === SubmissionFormat::REPOSITORY
                ? ['prohibited']
                : ['nullable', 'file', 'extensions:zip', 'mimes:zip', 'max:20480'];
        }

        return $rules;
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'reason.required' => 'Informe a justificativa do recurso',
            'reason.min' => 'A justificativa do recurso deve ter pelo menos 10 caracteres',
            'repository_url.prohibited' => 'Este desafio aceita apenas entregas em arquivo .zip',
            'demo_url.prohibited' => 'Desafios com avaliação cega não permitem link de demonstração externo para preservar o anonimato',
            'archive.mimes' => 'O arquivo anexado deve estar no formato .zip',
            'archive.max' => 'O arquivo .zip pode ter no máximo 20 MB',
            'archive.prohibited' => 'Este desafio aceita apenas entregas via repositório Git',
            'archive.extensions' => 'O arquivo anexado deve possuir extensão .zip',
        ];
    }
}
