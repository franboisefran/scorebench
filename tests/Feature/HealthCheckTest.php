<?php

declare(strict_types=1);

it('responds successfully on the production healthcheck endpoint', function (): void {
    $this->get('/up')
        ->assertOk();
});
