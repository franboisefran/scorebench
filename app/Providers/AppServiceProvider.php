<?php

declare(strict_types=1);

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Validation\Rules\Password;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services
     */
    public function boot(): void
    {
        Password::defaults(function (): Password {
            return Password::min(8)
                ->mixedCase()
                ->numbers()
                ->symbols();
        });

        RateLimiter::for(
            'certificate-verify',
            static fn (Request $request): Limit => Limit::perMinute(30)->by($request->ip()),
        );

        RateLimiter::for(
            'submissions',
            static fn (Request $request): Limit => Limit::perMinute(10)->by(
                (string) ($request->user()?->id ?: $request->ip()),
            ),
        );

        RateLimiter::for(
            'invitations',
            static fn (Request $request): Limit => Limit::perMinute(15)->by(
                (string) ($request->user()?->id ?: $request->ip()),
            ),
        );

        RateLimiter::for(
            'pdf-exports',
            static fn (Request $request): Limit => Limit::perMinute(15)->by(
                (string) ($request->user()?->id ?: $request->ip()),
            ),
        );
    }
}
