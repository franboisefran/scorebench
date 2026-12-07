<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Enums\ChallengeStatus;
use App\Models\Challenge;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<Challenge>
 */
class ChallengeFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $title = rtrim(fake()->unique()->sentence(3), '.');

        return [
            'created_by' => User::factory()->admin(),
            'title' => $title,
            'slug' => Str::slug($title).'-'.fake()->unique()->numberBetween(100, 9999),
            'description' => fake()->paragraph(),
            'formula' => '(criterion_1 + criterion_2) / 2',
            'evaluators_per_submission' => 2,
            'status' => ChallengeStatus::DRAFT,
        ];
    }

    public function open(): static
    {
        return $this->state(fn (array $attributes): array => [
            'status' => ChallengeStatus::OPEN,
        ]);
    }

    public function evaluating(): static
    {
        return $this->state(fn (array $attributes): array => [
            'status' => ChallengeStatus::EVALUATING,
        ]);
    }

    public function closed(): static
    {
        return $this->state(fn (array $attributes): array => [
            'status' => ChallengeStatus::CLOSED,
        ]);
    }
}
