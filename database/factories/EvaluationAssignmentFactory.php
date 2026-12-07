<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Enums\AssignmentStatus;
use App\Models\Challenge;
use App\Models\EvaluationAssignment;
use App\Models\Submission;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<EvaluationAssignment>
 */
class EvaluationAssignmentFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'challenge_id' => Challenge::factory(),
            'submission_id' => Submission::factory(),
            'evaluator_id' => User::factory()->evaluator(),
            'status' => AssignmentStatus::PENDING,
            'computed_score' => null,
            'feedback' => null,
            'completed_at' => null,
        ];
    }

    public function forSubmission(Submission $submission): static
    {
        return $this->state(fn (array $attributes): array => [
            'challenge_id' => $submission->challenge_id,
            'submission_id' => $submission->id,
        ]);
    }

    public function completed(float $score = 8.5): static
    {
        return $this->state(fn (array $attributes): array => [
            'status' => AssignmentStatus::COMPLETED,
            'computed_score' => $score,
            'feedback' => fake()->sentence(),
            'completed_at' => now(),
        ]);
    }
}
