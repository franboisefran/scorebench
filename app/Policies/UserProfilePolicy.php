<?php

declare(strict_types=1);

namespace App\Policies;

use App\Models\User;
use Illuminate\Auth\Access\Response;

class UserProfilePolicy
{
    public function view(?User $viewer, User $target): Response|bool
    {
        if ($target->hasPublicProfile()) {
            return true;
        }

        if ($viewer === null) {
            return Response::denyAsNotFound();
        }

        if ($viewer->is($target) || $viewer->isAdmin() || $viewer->isEvaluator()) {
            return true;
        }

        return Response::denyAsNotFound();
    }

    public function update(User $viewer, User $target): bool
    {
        return $viewer->is($target);
    }
}
