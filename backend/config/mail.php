<?php

declare(strict_types=1);

return [
    'driver' => \Tolkora\Core\Env::get('MAIL_DRIVER') ?: 'log',
];
