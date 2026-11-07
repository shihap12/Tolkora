<?php

declare(strict_types=1);

namespace Tolkora\Core;

use Tolkora\Exceptions\Http;

final class RequestSecurity
{
    public static function assertOrigin(Request $request, Config $config): void
    {
        $origin = $request->headers['origin'] ?? '';
        $allowed = (string) $config->get('security.allowed_origin', '');
        $host = $request->headers['host'] ?? '';
        $originHost = is_string($origin) ? strtolower((string) parse_url($origin, PHP_URL_HOST)) : '';
        $originPort = is_string($origin) ? parse_url($origin, PHP_URL_PORT) : null;
        $hostName = $host !== '' ? strtolower((string) (parse_url('//' . $host, PHP_URL_HOST) ?: $host)) : '';
        $hostPort = $host !== '' ? parse_url('//' . $host, PHP_URL_PORT) : null;

        if (
            $origin === '' || $hostName === '' || $originHost === '' || $hostName !== $originHost
            || $originPort !== $hostPort
            || ($allowed !== '' && !hash_equals($allowed, (string) $origin))
        ) {
            throw new Http('FORBIDDEN', 'Origin not allowed', 403);
        }
    }

    public static function assertCsrf(Request $request, Session $session): void
    {
        if ($request->path === '/api/v1/auth/google') {
            if ($session->validCsrf($request->headers['x-csrf-token'] ?? null)) {
                return;
            }
            $csrf = (string) ($request->body['g_csrf_token'] ?? '');
            if ($csrf === '' || !hash_equals((string) ($request->cookies['g_csrf_token'] ?? ''), $csrf)) {
                throw new Http('CSRF_INVALID', 'CSRF validation failed', 403);
            }
            return;
        }

        if (!$session->validCsrf($request->headers['x-csrf-token'] ?? null)) {
            throw new Http('CSRF_INVALID', 'CSRF validation failed', 403);
        }
    }
}
