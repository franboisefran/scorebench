<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Models\User;
use App\Queries\Profile\UserProfileShowQuery;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class UserProfileController extends Controller
{
    /**
     * @var list<string>
     */
    private const ALLOWED_AVATAR_MIMES = [
        'image/jpeg',
        'image/png',
        'image/webp',
    ];

    public function me(Request $request, UserProfileShowQuery $query): Response
    {
        $user = $request->user();

        return Inertia::render('profiles/show', $query->execute($user, $user));
    }

    public function show(Request $request, User $user, UserProfileShowQuery $query): Response
    {
        Gate::authorize('view', $user);

        return Inertia::render('profiles/show', $query->execute($user, $request->user()));
    }

    public function avatar(User $user): StreamedResponse
    {
        Gate::authorize('view', $user);

        $profile = $user->profile;

        if ($profile === null || ! $profile->hasAvatar() || ! Storage::exists($profile->avatar_path)) {
            abort(404);
        }

        $mime = $profile->avatar_mime ?? Storage::mimeType($profile->avatar_path);

        if (! is_string($mime) || ! in_array($mime, self::ALLOWED_AVATAR_MIMES, true)) {
            abort(404);
        }

        $cacheControl = $user->hasPublicProfile()
            ? 'public, max-age=3600'
            : 'private, max-age=300';

        return Storage::response(
            $profile->avatar_path,
            null,
            [
                'Content-Type' => $mime,
                'X-Content-Type-Options' => 'nosniff',
                'Cache-Control' => $cacheControl,
            ],
        );
    }
}
