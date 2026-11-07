<?php

declare(strict_types=1);

return [
    'driver' => getenv('MAIL_DRIVER') ?: 'log',
];
