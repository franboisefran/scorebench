<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Enums\ChallengeAuditCategory;
use App\Models\Challenge;
use App\Models\ChallengeAuditLog;
use App\Support\PaginationPayload;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class ChallengeAuditController extends Controller
{
    public function __invoke(Request $request, Challenge $challenge): Response
    {
        Gate::authorize('viewAudit', $challenge);

        $search = trim((string) $request->string('q', ''));
        $category = (string) $request->string('category', 'all');
        $actorFilter = (string) $request->string('actor', 'all');

        if ($category !== 'all' && ! in_array($category, ChallengeAuditCategory::values(), true)) {
            $category = 'all';
        }

        $countsByCategory = $challenge->auditLogs()
            ->selectRaw('category, COUNT(*) as total')
            ->groupBy('category')
            ->pluck('total', 'category')
            ->map(static fn (mixed $value): int => (int) $value)
            ->all();

        $totalCount = array_sum($countsByCategory);

        $counts = ['all' => $totalCount];
        foreach (ChallengeAuditCategory::cases() as $case) {
            $counts[$case->value] = $countsByCategory[$case->value] ?? 0;
        }

        $actors = $challenge->auditLogs()
            ->whereNotNull('actor_id')
            ->with('actor:id,name')
            ->select('actor_id')
            ->distinct()
            ->get()
            ->map(static fn (ChallengeAuditLog $log): ?array => $log->actor !== null ? [
                'id' => (string) $log->actor->id,
                'name' => $log->actor->name,
            ] : null)
            ->filter()
            ->sortBy('name')
            ->values()
            ->all();

        $hasSystemEvents = $challenge->auditLogs()->whereNull('actor_id')->exists();

        if ($actorFilter !== 'all' && $actorFilter !== 'system') {
            $validActorIds = array_column($actors, 'id');
            if (! in_array($actorFilter, $validActorIds, true)) {
                $actorFilter = 'all';
            }
        }

        $query = $challenge->auditLogs()
            ->with('actor:id,name,email,role')
            ->latest('created_at')
            ->latest('id');

        if ($category !== 'all') {
            $query->where('category', $category);
        }

        if ($actorFilter === 'system') {
            $query->whereNull('actor_id');
        } elseif ($actorFilter !== 'all') {
            $query->where('actor_id', (int) $actorFilter);
        }

        if ($search !== '') {
            $pattern = '%'.mb_strtolower($search).'%';

            $query->where(static function (Builder $builder) use ($pattern): void {
                $builder->whereRaw('LOWER(summary) LIKE ?', [$pattern])
                    ->orWhereRaw("LOWER(COALESCE(actor_label, '')) LIKE ?", [$pattern])
                    ->orWhereHas('actor', static function (Builder $actorQuery) use ($pattern): void {
                        $actorQuery->whereRaw('LOWER(name) LIKE ?', [$pattern]);
                    });
            });
        }

        $paginator = $query->paginate(20)->withQueryString();
        $paginator->setCollection(
            $paginator->getCollection()->map(static fn (ChallengeAuditLog $log): array => [
                'id' => $log->id,
                'category' => $log->category->value,
                'category_label' => $log->category->label(),
                'event' => $log->event->value,
                'event_label' => $log->event->label(),
                'summary' => $log->summary,
                'actor_name' => $log->resolvedActorName(),
                'actor_role' => $log->actor?->role?->label(),
                'is_system' => $log->actor_id === null,
                'metadata' => $log->metadata ?? [],
                'created_at' => $log->created_at?->toIso8601String(),
            ]),
        );

        return Inertia::render('challenges/audit', [
            'challenge' => [
                'id' => $challenge->id,
                'title' => $challenge->title,
                'slug' => $challenge->slug,
                'status' => $challenge->status->value,
                'status_label' => $challenge->status->label(),
            ],
            'auditLogs' => PaginationPayload::from($paginator),
            'counts' => $counts,
            'categories' => array_map(
                static fn (ChallengeAuditCategory $case): array => [
                    'key' => $case->value,
                    'label' => $case->label(),
                ],
                ChallengeAuditCategory::cases(),
            ),
            'actors' => $actors,
            'hasSystemEvents' => $hasSystemEvents,
            'filters' => [
                'q' => $search,
                'category' => $category,
                'actor' => $actorFilter,
            ],
        ]);
    }
}
