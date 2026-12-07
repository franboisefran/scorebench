<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Models\Criterion;
use App\Models\EvaluationAssignment;
use App\Models\EvaluationScore;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<EvaluationScore>
 */
class EvaluationScoreFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'assignment_id' => EvaluationAssignment::factory(),
            'criterion_id' => Criterion::factory(),
            'score' => fake()->randomFloat(2, 0, 10),
            'comment' => fake()->optional()->sentence(),
        ];
    }
}
