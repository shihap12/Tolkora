<?php

declare(strict_types=1);

return [
    'env' => \Tolkora\Core\Env::get('APP_ENV') ?: 'production',
    'debug' => filter_var(\Tolkora\Core\Env::get('APP_DEBUG') ?: false, FILTER_VALIDATE_BOOLEAN),
    'url' => \Tolkora\Core\Env::get('APP_URL') ?: '',
    'calls_enabled' => filter_var(\Tolkora\Core\Env::get('CALLS_ENABLED') ?: false, FILTER_VALIDATE_BOOLEAN),
];
