<?php

namespace App\Http\Controllers\Settings;

use App\Actions\Profile\UpdateUserProfileAction;
use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Http\Requests\Profile\UpdateUserProfileRequest;
use App\Http\Requests\Settings\ProfileUpdateRequest;
use App\Models\User;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;

class ProfileController extends Controller
{
    /**
     * Show the user's profile settings page
     */
    public function edit(Request $request): Response
    {
        $user = $request->user()->loadMissing('profile');
        $profile = $user->profile;
        $hasAvatar = $profile?->hasAvatar() ?? false;

        return Inertia::render('settings/profile', [
            'mustVerifyEmail' => $user instanceof MustVerifyEmail,
            'status' => $request->session()->get('status'),
            'profileDetails' => [
                'headline' => $profile?->headline ?? '',
                'bio' => $profile?->bio ?? '',
                'location' => $profile?->location ?? '',
                'github_url' => $profile?->github_url ?? '',
                'linkedin_url' => $profile?->linkedin_url ?? '',
                'portfolio_url' => $profile?->portfolio_url ?? '',
                'skills' => array_values($profile?->skills ?? []),
                'specialties' => array_values($profile?->specialties ?? []),
                'is_available_for_review' => $profile?->is_available_for_review ?? true,
                'has_avatar' => $hasAvatar,
                'avatar_url' => $hasAvatar
                    ? route('user-profile.avatar', [
                        'user' => $user->id,
                        'v' => $profile?->updated_at?->timestamp,
                    ])
                    : null,
                'role' => $user->role->value,
                'can_edit_specialties' => $user->isAdmin() || $user->isEvaluator(),
                'can_edit_availability' => $user->isEvaluator(),
            ],
        ]);
    }

    /**
     * Update the user's platform profile details and avatar
     */
    public function updateDetails(
        UpdateUserProfileRequest $request,
        UpdateUserProfileAction $action,
    ): RedirectResponse {
        $action->execute(
            user: $request->user(),
            data: $request->validated(),
            avatar: $request->file('avatar'),
            removeAvatar: $request->boolean('remove_avatar'),
            isAvailableForReview: $request->has('is_available_for_review')
                ? $request->boolean('is_available_for_review')
                : null,
        );

        return to_route('profile.edit')->with('status', 'profile-details-updated');
    }

    /**
     * Update the user's profile settings
     */
    public function update(ProfileUpdateRequest $request): RedirectResponse
    {
        $request->user()->fill($request->validated());

        if ($request->user()->isDirty('email')) {
            $request->user()->email_verified_at = null;
        }

        $request->user()->save();

        return to_route('profile.edit');
    }

    /**
     * Delete the user's account
     */
    public function destroy(Request $request): RedirectResponse
    {
        $request->validate([
            'password' => ['required', 'current_password'],
        ]);

        $user = $request->user();

        if (
            $user->isAdmin()
            && User::query()->where('role', UserRole::ADMIN->value)->count() <= 1
        ) {
            return back()->withErrors([
                'password' => 'Não é possível excluir a conta do único administrador do sistema',
            ]);
        }

        $avatarPath = $user->profile()->value('avatar_path');

        Auth::logout();

        $user->delete();

        if (is_string($avatarPath) && $avatarPath !== '') {
            Storage::delete($avatarPath);
        }

        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect('/');
    }
}
