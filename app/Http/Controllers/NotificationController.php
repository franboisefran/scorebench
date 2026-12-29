<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Support\NotificationPreferences;
use App\Support\PaginationPayload;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Notifications\DatabaseNotification;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class NotificationController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();
        $search = trim((string) $request->string('q', ''));
        $status = (string) $request->string('status', 'all');
        $category = (string) $request->string('category', 'all');

        if (! in_array($status, ['all', 'unread', 'read'], true)) {
            $status = 'all';
        }

        if ($category !== 'all' && ! in_array($category, NotificationPreferences::categories(), true)) {
            $category = 'all';
        }

        $totalCount = $user->notifications()->count();
        $unreadCount = $user->unreadNotifications()->count();
        $readCount = max(0, $totalCount - $unreadCount);

        $query = $user->notifications()->latest();

        if ($status === 'unread') {
            $query->whereNull('read_at');
        } elseif ($status === 'read') {
            $query->whereNotNull('read_at');
        }

        $driver = DB::connection()->getDriverName();

        if ($category !== 'all') {
            $types = NotificationPreferences::typesForCategory($category);

            if ($types !== []) {
                $placeholders = implode(', ', array_fill(0, count($types), '?'));
                $typeExpr = $driver === 'pgsql'
                    ? "CAST(data AS jsonb) ->> 'type'"
                    : "json_extract(data, '$.type')";

                $query->whereRaw("{$typeExpr} IN ({$placeholders})", $types);
            }
        }

        if ($search !== '') {
            $pattern = '%'.mb_strtolower($search).'%';
            $titleExpr = $driver === 'pgsql'
                ? "LOWER(COALESCE(CAST(data AS jsonb) ->> 'title', ''))"
                : "LOWER(COALESCE(json_extract(data, '$.title'), ''))";
            $messageExpr = $driver === 'pgsql'
                ? "LOWER(COALESCE(CAST(data AS jsonb) ->> 'message', ''))"
                : "LOWER(COALESCE(json_extract(data, '$.message'), ''))";

            $query->where(static function (Builder $builder) use ($titleExpr, $messageExpr, $pattern): void {
                $builder->whereRaw("{$titleExpr} LIKE ?", [$pattern])
                    ->orWhereRaw("{$messageExpr} LIKE ?", [$pattern]);
            });
        }

        $paginator = $query->paginate(15)->withQueryString();
        $paginator->setCollection(
            $paginator->getCollection()->map(static fn (DatabaseNotification $notification): array => [
                'id' => $notification->id,
                'type' => (string) ($notification->data['type'] ?? 'generic'),
                'title' => (string) ($notification->data['title'] ?? 'Notificação'),
                'message' => (string) ($notification->data['message'] ?? ''),
                'url' => isset($notification->data['url']) ? (string) $notification->data['url'] : null,
                'read_at' => $notification->read_at?->toIso8601String(),
                'created_at' => $notification->created_at?->toIso8601String(),
            ]),
        );

        return Inertia::render('notifications/index', [
            'notificationsList' => PaginationPayload::from($paginator),
            'counts' => [
                'all' => $totalCount,
                'unread' => $unreadCount,
                'read' => $readCount,
            ],
            'filters' => [
                'q' => $search,
                'status' => $status,
                'category' => $category,
            ],
            'categories' => collect(NotificationPreferences::definitions())
                ->map(static fn (array $meta, string $key): array => [
                    'key' => $key,
                    'label' => $meta['label'],
                ])
                ->values()
                ->all(),
        ]);
    }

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

    public function destroy(Request $request, string $notificationId): RedirectResponse
    {
        $notification = $request->user()
            ->notifications()
            ->whereKey($notificationId)
            ->firstOrFail();

        $notification->delete();

        return back()->with('success', 'Notificação removida');
    }

    public function destroyRead(Request $request): RedirectResponse
    {
        $deleted = $request->user()
            ->readNotifications()
            ->delete();

        $message = $deleted > 0
            ? 'Notificações lidas removidas'
            : 'Nenhuma notificação lida para remover';

        return back()->with('success', $message);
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
