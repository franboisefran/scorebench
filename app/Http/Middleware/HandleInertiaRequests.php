<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use App\Enums\UserRole;
use Illuminate\Http\Request;
use Illuminate\Notifications\DatabaseNotification;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * @var string
     */
    protected $rootView = 'app';

    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        $user = $request->user();
        $role = $user?->role ?? UserRole::CANDIDATE;
        $avatarUrl = null;

        if ($user !== null) {
            $user->loadMissing('profile');

            if ($user->profile?->hasAvatar()) {
                $avatarUrl = route('user-profile.avatar', [
                    'user' => $user->id,
                    'v' => $user->profile->updated_at?->timestamp,
                ], false);
            }
        }

        return [
            ...parent::share($request),
            'name' => config('app.name'),
            'auth' => [
                'user' => $user ? [
                    'id' => $user->id,
                    'name' => $user->name,
                    'email' => $user->email,
                    'email_verified_at' => $user->email_verified_at,
                    'created_at' => $user->created_at,
                    'updated_at' => $user->updated_at,
                    'role' => $role->value,
                    'role_label' => $role->label(),
                    'avatar_url' => $avatarUrl,
                ] : null,
            ],
            'notifications' => $user ? [
                'unread_count' => $user->unreadNotifications()->count(),
                'items' => $user->notifications()
                    ->latest()
                    ->limit(10)
                    ->get()
                    ->map(static fn (DatabaseNotification $notification): array => [
                        'id' => $notification->id,
                        'type' => (string) ($notification->data['type'] ?? 'generic'),
                        'title' => (string) ($notification->data['title'] ?? 'Notificação'),
                        'message' => (string) ($notification->data['message'] ?? ''),
                        'url' => isset($notification->data['url']) ? (string) $notification->data['url'] : null,
                        'read_at' => $notification->read_at?->toIso8601String(),
                        'created_at' => $notification->created_at?->toIso8601String(),
                    ])
                    ->values()
                    ->all(),
            ] : null,
        ];
    }
}
