<?php

declare(strict_types=1);

return [
    'trusted_proxies' => array_values(array_filter(array_map(
        'trim',
        explode(',', (string) (getenv('TRUSTED_PROXIES') ?: ''))
    ))),
    'allowed_origin' => getenv('ALLOWED_ORIGIN') ?: '',
];
