<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Support\PaginationPayload;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class QueueMonitorController extends Controller
{
    public function index(Request $request): Response
    {
        abort_unless($request->user()?->isAdmin(), 403);

        $search = trim((string) $request->string('q', ''));
        $queueFilter = trim((string) $request->string('queue', 'all'));

        $pendingCount = DB::table('jobs')->count();
        $reservedCount = DB::table('jobs')->whereNotNull('reserved_at')->count();
        $failedCount = DB::table('failed_jobs')->count();

        $availableQueues = DB::table('failed_jobs')
            ->select('queue')
            ->distinct()
            ->pluck('queue')
            ->merge(DB::table('jobs')->select('queue')->distinct()->pluck('queue'))
            ->filter()
            ->unique()
            ->sort()
            ->values()
            ->all();

        if ($queueFilter !== 'all' && ! in_array($queueFilter, $availableQueues, true)) {
            $queueFilter = 'all';
        }

        $pendingJobs = DB::table('jobs')
            ->when($queueFilter !== 'all', static fn ($q) => $q->where('queue', $queueFilter))
            ->orderBy('available_at')
            ->limit(20)
            ->get()
            ->map(static function (object $job): array {
                return [
                    'id' => (int) $job->id,
                    'queue' => (string) $job->queue,
                    'job_name' => self::extractJobName((string) $job->payload),
                    'attempts' => (int) $job->attempts,
                    'is_reserved' => $job->reserved_at !== null,
                    'available_at' => Carbon::createFromTimestamp((int) $job->available_at)->toIso8601String(),
                    'created_at' => Carbon::createFromTimestamp((int) $job->created_at)->toIso8601String(),
                ];
            })
            ->values()
            ->all();

        $failedQuery = DB::table('failed_jobs')
            ->when($queueFilter !== 'all', static fn ($q) => $q->where('queue', $queueFilter))
            ->when($search !== '', static function ($query) use ($search): void {
                $pattern = '%'.mb_strtolower($search).'%';

                $query->where(static function ($nested) use ($pattern): void {
                    $nested->whereRaw('LOWER(uuid) LIKE ?', [$pattern])
                        ->orWhereRaw('LOWER(queue) LIKE ?', [$pattern])
                        ->orWhereRaw('LOWER(payload) LIKE ?', [$pattern])
                        ->orWhereRaw('LOWER(exception) LIKE ?', [$pattern]);
                });
            })
            ->orderByDesc('failed_at')
            ->orderByDesc('id');

        $paginator = $failedQuery->paginate(10)->withQueryString();
        $paginator->setCollection(
            $paginator->getCollection()->map(static function (object $job): array {
                $rawException = (string) $job->exception;
                $firstLine = strtok(trim($rawException), "\n") ?: 'Erro não detalhado';

                return [
                    'id' => (int) $job->id,
                    'uuid' => (string) $job->uuid,
                    'connection' => (string) $job->connection,
                    'queue' => (string) $job->queue,
                    'job_name' => self::extractJobName((string) $job->payload),
                    'exception_summary' => Str::limit($firstLine, 220),
                    'exception_trace' => Str::limit($rawException, 4000),
                    'failed_at' => Carbon::parse((string) $job->failed_at)->toIso8601String(),
                ];
            }),
        );

        return Inertia::render('queues/index', [
            'metrics' => [
                'connection' => (string) config('queue.default', 'database'),
                'pending' => $pendingCount,
                'reserved' => $reservedCount,
                'failed' => $failedCount,
            ],
            'pendingJobs' => $pendingJobs,
            'failedJobs' => PaginationPayload::from($paginator),
            'queues' => $availableQueues,
            'filters' => [
                'q' => $search,
                'queue' => $queueFilter,
            ],
        ]);
    }

    public function retry(Request $request, string $uuid): RedirectResponse
    {
        abort_unless($request->user()?->isAdmin(), 403);

        $exists = DB::table('failed_jobs')->where('uuid', $uuid)->exists();
        abort_unless($exists, 404);

        Artisan::call('queue:retry', ['id' => [$uuid]]);

        return back()->with('success', 'Job reenfileirado para nova tentativa');
    }

    public function retryAll(Request $request): RedirectResponse
    {
        abort_unless($request->user()?->isAdmin(), 403);

        if (DB::table('failed_jobs')->count() === 0) {
            return back()->with('success', 'Não há jobs falhos para reprocessar');
        }

        Artisan::call('queue:retry', ['id' => ['all']]);

        return back()->with('success', 'Todos os jobs falhos foram reenfileirados');
    }

    public function destroy(Request $request, string $uuid): RedirectResponse
    {
        abort_unless($request->user()?->isAdmin(), 403);

        $exists = DB::table('failed_jobs')->where('uuid', $uuid)->exists();
        abort_unless($exists, 404);

        Artisan::call('queue:forget', ['id' => $uuid]);

        return back()->with('success', 'Job falho descartado');
    }

    public function flush(Request $request): RedirectResponse
    {
        abort_unless($request->user()?->isAdmin(), 403);

        Artisan::call('queue:flush');

        return back()->with('success', 'Histórico de jobs falhos limpo');
    }

    private static function extractJobName(string $payload): string
    {
        $decoded = json_decode($payload, true);

        if (! is_array($decoded)) {
            return 'Job desconhecido';
        }

        $name = $decoded['displayName'] ?? $decoded['job'] ?? 'Job desconhecido';

        return is_string($name) && $name !== '' ? $name : 'Job desconhecido';
    }
}
