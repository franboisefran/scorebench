<?php

use App\Http\Controllers\DashboardController;
use App\Http\Controllers\UserProfileController;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::get('/', function () {
    return Inertia::render('welcome');
})->name('home');

Route::middleware(['auth', 'verified'])->group(function () {
    Route::get('dashboard', DashboardController::class)->name('dashboard');
});

Route::middleware('auth')->group(function () {
    Route::get('profile', [UserProfileController::class, 'me'])->name('user-profile.me');
});

Route::get('profiles/{user}', [UserProfileController::class, 'show'])
    ->whereNumber('user')
    ->middleware('throttle:60,1')
    ->name('user-profile.show');

Route::get('profiles/{user}/avatar', [UserProfileController::class, 'avatar'])
    ->whereNumber('user')
    ->middleware('throttle:120,1')
    ->name('user-profile.avatar');

require __DIR__.'/settings.php';
require __DIR__.'/auth.php';
require __DIR__.'/scorebench.php';
