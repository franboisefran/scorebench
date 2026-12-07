<?php

declare(strict_types=1);

namespace App\Http\Requests\Evaluations;

use App\Models\EvaluationAssignment;
use Illuminate\Foundation\Http\FormRequest;

class SubmitEvaluationRequest extends FormRequest
{
    public function authorize(): bool
    {
        $assignment = $this->route('assignment');

        return $assignment instanceof EvaluationAssignment
            && ($this->user()?->can('evaluate', $assignment) ?? false);
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'scores' => ['required', 'array', 'min:1'],
            'scores.*' => ['required', 'numeric'],
            'comments' => ['sometimes', 'array'],
            'comments.*' => ['nullable', 'string', 'max:2000'],
            'feedback' => ['nullable', 'string', 'max:5000'],
        ];
    }
}
