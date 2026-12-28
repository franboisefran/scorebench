<?php

declare(strict_types=1);

namespace App\Policies;

use App\Enums\AssignmentStatus;
use App\Enums\ChallengeStatus;
use App\Models\EvaluationAssignment;
use App\Models\User;

class EvaluationAssignmentPolicy
{
    public function view(User $user, EvaluationAssignment $assignment): bool
    {
        if ($user->isAdmin()) {
            return true;
        }

        return $user->isEvaluator() && $assignment->evaluator_id === $user->id;
    }

    public function evaluate(User $user, EvaluationAssignment $assignment): bool
    {
        if (! $user->isEvaluator() || $assignment->evaluator_id !== $user->id) {
            return false;
        }

        if ($assignment->status !== AssignmentStatus::PENDING) {
            return false;
        }

        $assignment->loadMissing('challenge');

        return $assignment->challenge?->status === ChallengeStatus::EVALUATING;
    }

    public function viewAny(User $user): bool
    {
        return $user->isAdmin() || $user->isEvaluator();
    }
}
