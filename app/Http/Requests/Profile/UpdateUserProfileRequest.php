<?php

declare(strict_types=1);

namespace App\Http\Requests\Profile;

use Illuminate\Foundation\Http\FormRequest;

class UpdateUserProfileRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    /**
     * @return array<string, array<int, string>>
     */
    public function rules(): array
    {
        return [
            'headline' => ['nullable', 'string', 'max:120'],
            'bio' => ['nullable', 'string', 'max:2000'],
            'location' => ['nullable', 'string', 'max:100'],
            'github_url' => ['nullable', 'url:http,https', 'max:255'],
            'linkedin_url' => ['nullable', 'url:http,https', 'max:255'],
            'portfolio_url' => ['nullable', 'url:http,https', 'max:255'],
            'skills' => ['nullable', 'array', 'max:20'],
            'skills.*' => ['required', 'string', 'max:40', 'distinct:ignore_case'],
            'specialties' => ['nullable', 'array', 'max:15'],
            'specialties.*' => ['required', 'string', 'max:50', 'distinct:ignore_case'],
            'is_available_for_review' => ['sometimes', 'boolean'],
            'avatar' => [
                'nullable',
                'file',
                'image',
                'mimes:jpg,jpeg,png,webp',
                'dimensions:min_width=64,min_height=64,max_width=4096,max_height=4096',
                'max:2048',
            ],
            'remove_avatar' => ['sometimes', 'boolean'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'avatar.mimes' => 'A foto precisa estar em JPG, PNG ou WebP (SVG não é permitido)',
            'avatar.max' => 'A foto de perfil deve ter no máximo 2 MB',
            'avatar.dimensions' => 'A imagem deve ter entre 64x64 e 4096x4096 pixels',
            'github_url.url' => 'Informe uma URL válida começando com http:// ou https://',
            'linkedin_url.url' => 'Informe uma URL válida começando com http:// ou https://',
            'portfolio_url.url' => 'Informe uma URL válida começando com http:// ou https://',
        ];
    }
}
