<?php

declare(strict_types=1);

namespace Tolkora\Services;

use Tolkora\Core\Config;
use Tolkora\Exceptions\Http;

final class TurnstileVerifier
{
    public function __construct(private Config $config)
    {
    }

    public function verify(string $token, string $remoteAddress): void
    {
        $secret = (string) $this->config->get('turnstile.secret_key', '');
        if ($secret === '' || $token === '') {
            throw new Http('CAPTCHA_REQUIRED', 'Security verification is required', 403);
        }

        $body = http_build_query([
            'secret' => $secret,
            'response' => $token,
            'remoteip' => $remoteAddress === 'unknown' ? null : $remoteAddress,
        ]);
        $context = stream_context_create([
            'http' => [
                'method' => 'POST',
                'header' => "Content-Type: application/x-www-form-urlencoded\r\nAccept: application/json\r\n",
                'content' => $body,
                'timeout' => 5,
                'ignore_errors' => true,
            ],
        ]);
        $raw = @file_get_contents((string) $this->config->get('turnstile.siteverify_url'), false, $context);
        $result = is_string($raw) ? json_decode($raw, true) : null;
        if (!is_array($result) || ($result['success'] ?? false) !== true) {
            throw new Http('CAPTCHA_INVALID', 'Security verification failed', 403);
        }
    }
}
