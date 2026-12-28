<?php

declare(strict_types=1);

namespace App\Http\Requests\Submissions;

use App\Enums\SubmissionFormat;
use App\Models\Challenge;
use App\Models\Submission;
use Illuminate\Foundation\Http\FormRequest;

class StoreSubmissionRequest extends FormRequest
{
    public function authorize(): bool
    {
        $challenge = $this->route('challenge');

        return $challenge instanceof Challenge
            && ($this->user()?->can('create', [Submission::class, $challenge]) ?? false);
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $challenge = $this->route('challenge');
        $isBlind = $challenge instanceof Challenge && $challenge->blind_review;
        $format = $challenge instanceof Challenge
            ? ($challenge->submission_format ?? SubmissionFormat::BOTH)
            : SubmissionFormat::BOTH;

        $repositoryRules = $isBlind
            ? ['prohibited']
            : match ($format) {
                SubmissionFormat::REPOSITORY => ['required', 'url:http,https', 'max:2048'],
                SubmissionFormat::ARCHIVE => ['prohibited'],
                SubmissionFormat::BOTH => ['required_without:archive', 'nullable', 'url:http,https', 'max:2048'],
            };

        $archiveRules = match ($format) {
            SubmissionFormat::REPOSITORY => ['prohibited'],
            SubmissionFormat::ARCHIVE => ['required', 'file', 'extensions:zip', 'mimes:zip', 'max:20480'],
            SubmissionFormat::BOTH => ['required_without:repository_url', 'nullable', 'file', 'extensions:zip', 'mimes:zip', 'max:20480'],
        };

        return [
            'title' => ['required', 'string', 'max:255'],
            'repository_url' => $repositoryRules,
            'archive' => $archiveRules,
            'tech_stack' => ['nullable', 'string', 'max:120'],
            'demo_url' => $isBlind ? ['prohibited'] : ['nullable', 'url:http,https', 'max:2048'],
            'notes' => ['nullable', 'string', 'max:5000'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'repository_url.required' => 'Informe a URL do repositório Git para enviar sua entrega',
            'repository_url.required_without' => 'Informe a URL do repositório ou anexe um arquivo .zip',
            'repository_url.prohibited' => 'Este desafio aceita apenas entregas em arquivo .zip',
            'archive.required' => 'Anexe o arquivo .zip do projeto para enviar sua entrega',
            'archive.required_without' => 'Anexe um arquivo .zip ou informe a URL do repositório',
            'archive.extensions' => 'O arquivo anexado deve possuir extensão .zip',
            'archive.mimes' => 'O arquivo anexado deve estar no formato .zip',
            'archive.max' => 'O arquivo .zip pode ter no máximo 20 MB',
            'archive.prohibited' => 'Este desafio aceita apenas entregas via repositório Git',
            'demo_url.prohibited' => 'Desafios com avaliação cega não permitem link de demonstração externo para preservar o anonimato',
        ];
    }
}
