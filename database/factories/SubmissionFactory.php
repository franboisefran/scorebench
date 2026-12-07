<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Models\Challenge;
use App\Models\Submission;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Submission>
 */
class SubmissionFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'challenge_id' => Challenge::factory(),
            'candidate_id' => User::factory()->candidate(),
            'title' => rtrim(fake()->sentence(4), '.'),
            'repository_url' => fake()->url(),
            'notes' => fake()->optional()->paragraph(),
            'submitted_at' => now(),
        ];
    }
}
