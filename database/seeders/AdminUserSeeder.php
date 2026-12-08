<?php

declare(strict_types=1);

namespace Database\Seeders;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Database\Seeder;

class AdminUserSeeder extends Seeder
{
    public function run(): void
    {
        $name = trim((string) config('scorebench.admin.name', 'Administrador'));
        $email = trim((string) config('scorebench.admin.email', ''));
        $password = (string) config('scorebench.admin.password', '');

        if ($email === '' || $password === '') {
            $this->command?->warn('SCOREBENCH_ADMIN_EMAIL ou SCOREBENCH_ADMIN_PASSWORD não configurados. Nenhum usuário administrador foi criado.');

            return;
        }

        User::updateOrCreate(
            ['email' => $email],
            [
                'name' => $name !== '' ? $name : 'Administrador',
                'password' => $password,
                'role' => UserRole::ADMIN,
                'email_verified_at' => now(),
            ],
        );
    }
}
