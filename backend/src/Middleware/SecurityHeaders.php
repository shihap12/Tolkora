<?php

declare(strict_types=1);

namespace Tolkora\Middleware;

final class SecurityHeaders
{
    public static function apply(): void
    {
        header("X-Content-Type-Options: nosniff");
        header("Referrer-Policy: strict-origin-when-cross-origin");
        header("X-Frame-Options: DENY");
        header("Cross-Origin-Opener-Policy: same-origin-allow-popups");
        header("Permissions-Policy: microphone=(self)");
        header("Content-Security-Policy: default-src 'self'; script-src 'self' https://accounts.google.com/gsi/client; style-src 'self' 'unsafe-inline' https://accounts.google.com https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: https://accounts.google.com https://*.googleusercontent.com; frame-src https://accounts.google.com; connect-src 'self' https://accounts.google.com https://generativelanguage.googleapis.com wss://generativelanguage.googleapis.com wss://api.elevenlabs.io; frame-ancestors 'none'");
        if (!empty($_SERVER['HTTPS'])) {
            header('Strict-Transport-Security: max-age=31536000; includeSubDomains');
        }
    }
}
