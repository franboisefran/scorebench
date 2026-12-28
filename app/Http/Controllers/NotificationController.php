<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class NotificationController extends Controller
{
    public function markAsRead(Request $request, string $notificationId): RedirectResponse
    {
        $notification = $request->user()
            ->notifications()
            ->whereKey($notificationId)
            ->firstOrFail();

        $notification->markAsRead();

        $redirectUrl = $request->input('redirect');

        if (is_string($redirectUrl) && $this->isSafeInternalRedirect($redirectUrl)) {
            return redirect($redirectUrl);
        }

        return back();
    }

    public function markAllAsRead(Request $request): RedirectResponse
    {
        $request->user()
            ->unreadNotifications()
            ->update(['read_at' => now()]);

        return back();
    }

    private function isSafeInternalRedirect(string $url): bool
    {
        if ($url === '' || ! str_starts_with($url, '/') || str_starts_with($url, '//') || str_starts_with($url, '/\\')) {
            return false;
        }

        if (preg_match('/[\x00-\x1F\x7F]/', $url) === 1) {
            return false;
        }

        $parsed = parse_url($url);

        return $parsed !== false
            && ! isset($parsed['scheme'])
            && ! isset($parsed['host']);
    }
}
