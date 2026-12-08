<?php

declare(strict_types=1);

return [
    'admin' => [
        'name' => env('SCOREBENCH_ADMIN_NAME', 'Administrador'),
        'email' => env('SCOREBENCH_ADMIN_EMAIL'),
        'password' => env('SCOREBENCH_ADMIN_PASSWORD'),
    ],
];
