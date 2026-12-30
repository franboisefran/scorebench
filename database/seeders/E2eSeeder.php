<?php

declare(strict_types=1);

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use RuntimeException;

class E2eSeeder extends Seeder
{
    public function run(): void
    {
        if (app()->isProduction()) {
            throw new RuntimeException('E2eSeeder não pode ser executado em ambiente de produção');
        }

        $this->call(DemoSeeder::class);

        $password = (string) env('E2E_USER_PASSWORD', 'ScoreBenchE2E!2026');

        $emails = [
            'admin@scorebench.test',
            'avaliador1@scorebench.test',
            'candidato1@scorebench.test',
        ];

        User::query()
            ->whereIn('email', $emails)
            ->get()
            ->each(static function (User $user) use ($password): void {
                $user->forceFill([
                    'password' => $password,
                    'email_verified_at' => $user->email_verified_at ?? now(),
                ])->save();
            });
    }
}
