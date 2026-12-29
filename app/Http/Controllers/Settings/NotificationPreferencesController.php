<?php

declare(strict_types=1);

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Support\NotificationPreferences;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class NotificationPreferencesController extends Controller
{
    public function edit(Request $request): Response
    {
        $user = $request->user();
        $resolved = $user->emailNotificationPreferences();

        $categories = collect(NotificationPreferences::definitions())
            ->map(static fn (array $meta, string $key): array => [
                'key' => $key,
                'label' => $meta['label'],
                'description' => $meta['description'],
                'email_enabled' => $resolved[$key] ?? true,
            ])
            ->values()
            ->all();

        return Inertia::render('settings/notifications', [
            'categories' => $categories,
            'preferences' => $resolved,
        ]);
    }

    public function update(Request $request): RedirectResponse
    {
        $rules = [];

        foreach (NotificationPreferences::categories() as $category) {
            $rules[$category] = ['required', 'boolean'];
        }

        $validated = $request->validate($rules);

        $preferences = [];
        foreach (NotificationPreferences::categories() as $category) {
            $preferences[$category] = (bool) $validated[$category];
        }

        $user = $request->user();
        $user->notification_preferences = $preferences;
        $user->save();

        return to_route('notifications.preferences.edit')
            ->with('success', 'Preferências de notificação atualizadas');
    }
}
