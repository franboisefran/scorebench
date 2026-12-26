<?php

declare(strict_types=1);

return [
    'admin' => [
        'name' => env('SCOREBENCH_ADMIN_NAME', 'Administrador'),
        'email' => env('SCOREBENCH_ADMIN_EMAIL'),
        'password' => env('SCOREBENCH_ADMIN_PASSWORD'),
    ],

    'closed_challenge_delete_after_days' => max(0, (int) env('SCOREBENCH_CLOSED_DELETE_AFTER_DAYS', 30)),

    'homologation_appeal_window_hours' => max(1, (int) env('SCOREBENCH_APPEAL_WINDOW_HOURS', 48)),
];
