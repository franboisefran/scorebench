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
        $format = $submission instanceof Submission
            ? ($submission->challenge()->value('submission_format') ?? SubmissionFormat::BOTH->value)
            : SubmissionFormat::BOTH->value;

        $rules = [
            'reason' => ['required', 'string', 'min:10', 'max:2000'],
        ];

        if ($allowsResubmission) {
            $rules['repository_url'] = $format === SubmissionFormat::ARCHIVE->value
                ? ['prohibited']
                : ['nullable', 'url:http,https', 'max:2048'];
            $rules['demo_url'] = ['nullable', 'url:http,https', 'max:2048'];
            $rules['tech_stack'] = ['nullable', 'string', 'max:120'];
            $rules['notes'] = ['nullable', 'string', 'max:5000'];
            $rules['archive'] = $format === SubmissionFormat::REPOSITORY->value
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
            'archive.mimes' => 'O arquivo anexado deve estar no formato .zip',
            'archive.max' => 'O arquivo .zip pode ter no máximo 20 MB',
            'archive.prohibited' => 'Este desafio aceita apenas entregas via repositório Git',
            'archive.extensions' => 'O arquivo anexado deve possuir extensão .zip',
        ];
    }
}
