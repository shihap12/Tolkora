<?php

declare(strict_types=1);

return [
    'secret_key' => \Tolkora\Core\Env::get('CLOUDFLARE_TURNSTILE_SECRET_KEY') ?: '',
    'siteverify_url' => 'https://challenges.cloudflare.com/turnstile/v0/siteverify',
];
