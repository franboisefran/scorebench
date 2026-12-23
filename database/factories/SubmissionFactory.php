<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Enums\HomologationStatus;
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
            'homologation_status' => HomologationStatus::APPROVED,
            'homologated_at' => now(),
        ];
    }

    public function pending(): static
    {
        return $this->state(fn (array $attributes): array => [
            'homologation_status' => HomologationStatus::PENDING,
            'homologation_notes' => null,
            'homologated_at' => null,
            'homologated_by' => null,
        ]);
    }

    public function rejected(string $reason = 'Requisitos mínimos não atendidos'): static
    {
        return $this->state(fn (array $attributes): array => [
            'homologation_status' => HomologationStatus::REJECTED,
            'homologation_notes' => $reason,
            'homologated_at' => now(),
        ]);
    }
}
