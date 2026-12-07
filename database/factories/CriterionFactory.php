<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Models\Challenge;
use App\Models\Criterion;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Criterion>
 */
class CriterionFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'challenge_id' => Challenge::factory(),
            'name' => ucfirst(fake()->words(2, true)),
            'key' => 'criterion_'.fake()->unique()->numberBetween(1, 99999),
            'min_score' => 0.0,
            'max_score' => 10.0,
            'sort_order' => 0,
        ];
    }
}
