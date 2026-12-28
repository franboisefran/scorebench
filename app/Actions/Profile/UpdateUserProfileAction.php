<?php

declare(strict_types=1);

namespace App\Actions\Profile;

use App\Models\User;
use App\Models\UserProfile;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Throwable;

class UpdateUserProfileAction
{
    /**
     * @param  array<string, mixed>  $data
     */
    public function execute(
        User $user,
        array $data,
        ?UploadedFile $avatar = null,
        bool $removeAvatar = false,
        ?bool $isAvailableForReview = null,
    ): UserProfile {
        $existingProfile = $user->profile()->first();
        $previousAvatarPath = $existingProfile?->avatar_path;

        $newAvatarPath = null;
        $newAvatarMime = null;

        if ($avatar !== null) {
            $newAvatarPath = $avatar->store('profiles/avatars');
            $newAvatarMime = $avatar->getMimeType();
        }

        $attributes = [
            'headline' => $this->normalizeOptionalString($data['headline'] ?? null),
            'bio' => $this->normalizeOptionalString($data['bio'] ?? null),
            'location' => $this->normalizeOptionalString($data['location'] ?? null),
            'github_url' => $this->normalizeOptionalString($data['github_url'] ?? null),
            'linkedin_url' => $this->normalizeOptionalString($data['linkedin_url'] ?? null),
            'portfolio_url' => $this->normalizeOptionalString($data['portfolio_url'] ?? null),
            'skills' => $this->normalizeTags($data['skills'] ?? []),
        ];

        if ($user->isAdmin() || $user->isEvaluator()) {
            $attributes['specialties'] = $this->normalizeTags($data['specialties'] ?? []);
        }

        if ($user->isEvaluator() && $isAvailableForReview !== null) {
            $attributes['is_available_for_review'] = $isAvailableForReview;
        }

        if ($newAvatarPath !== null) {
            $attributes['avatar_path'] = $newAvatarPath;
            $attributes['avatar_mime'] = $newAvatarMime;
        } elseif ($removeAvatar) {
            $attributes['avatar_path'] = null;
            $attributes['avatar_mime'] = null;
        }

        try {
            $profile = UserProfile::query()->updateOrCreate(
                ['user_id' => $user->id],
                $attributes,
            );
        } catch (Throwable $exception) {
            if ($newAvatarPath !== null) {
                Storage::delete($newAvatarPath);
            }

            throw $exception;
        }

        if ($previousAvatarPath !== null && ($newAvatarPath !== null || $removeAvatar)) {
            Storage::delete($previousAvatarPath);
        }

        $user->setRelation('profile', $profile);

        return $profile;
    }

    private function normalizeOptionalString(mixed $value): ?string
    {
        if (! is_string($value)) {
            return null;
        }

        $trimmed = trim($value);

        return $trimmed !== '' ? $trimmed : null;
    }

    /**
     * @return list<string>
     */
    private function normalizeTags(mixed $rawTags): array
    {
        if (! is_array($rawTags)) {
            return [];
        }

        $seen = [];
        $normalized = [];

        foreach ($rawTags as $tag) {
            if (! is_string($tag)) {
                continue;
            }

            $trimmed = trim($tag);

            if ($trimmed === '') {
                continue;
            }

            $key = Str::lower($trimmed);

            if (isset($seen[$key])) {
                continue;
            }

            $seen[$key] = true;
            $normalized[] = $trimmed;
        }

        return $normalized;
    }
}
