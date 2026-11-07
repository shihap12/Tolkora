<?php

declare(strict_types=1);

return [
    'env' => getenv('APP_ENV') ?: 'production',
    'debug' => filter_var(getenv('APP_DEBUG') ?: false, FILTER_VALIDATE_BOOLEAN),
    'url' => getenv('APP_URL') ?: '',
    'calls_enabled' => filter_var(getenv('CALLS_ENABLED') ?: false, FILTER_VALIDATE_BOOLEAN),
];
