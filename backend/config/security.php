<?php

declare(strict_types=1);

return [
    'trusted_proxies' => array_values(array_filter(array_map(
        'trim',
        explode(',', (string) (\Tolkora\Core\Env::get('TRUSTED_PROXIES') ?: ''))
    ))),
    'allowed_origin' => \Tolkora\Core\Env::get('ALLOWED_ORIGIN') ?: '',
];
