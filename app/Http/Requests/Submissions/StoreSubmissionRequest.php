<?php

declare(strict_types=1);

namespace App\Http\Requests\Submissions;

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
        return [
            'title' => ['required', 'string', 'max:255'],
            'repository_url' => ['nullable', 'url:http,https', 'max:500'],
            'notes' => ['nullable', 'string', 'max:5000'],
        ];
    }
}
