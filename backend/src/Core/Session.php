<?php

declare(strict_types=1);

namespace Tolkora\Core;

final class Session
{
    public function __construct(private int $lifetime = 604800)
    {
    }

    public function start(): void
    {
        if (session_status() === PHP_SESSION_ACTIVE) {
            return;
        }

        $secure = !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off';
        $lifetime = $this->lifetime; // absolute lifetime (config session.absolute_seconds)
        ini_set('session.gc_maxlifetime', (string) $lifetime);
        session_name('tolkora_sid');
        $cookiePath = '/';
        $scriptName = (string) ($_SERVER['SCRIPT_NAME'] ?? '');
        if (str_starts_with($scriptName, '/tolkora/')) {
            $cookiePath = '/tolkora/';
        }

        session_set_cookie_params([
            'lifetime' => $lifetime,
            'secure' => $secure,
            'httponly' => true,
            'samesite' => 'Lax',
            'path' => $cookiePath,
        ]);
        session_start();
    }

    public function userId(): ?string
    {
        return isset($_SESSION['user_id']) ? (string) $_SESSION['user_id'] : null;
    }

    public function login(string $id): void
    {
        session_regenerate_id(true);
        $_SESSION['user_id'] = $id;
        $_SESSION['last_activity'] = time();
    }

    public function logout(): void
    {
        unset($_SESSION['user_id'], $_SESSION['last_activity']);
        // Keep captcha verification valid so user returns to login.html without repeating captcha
        $_SESSION['captcha_verified_at'] = time();
        session_regenerate_id(true);
    }

    public function csrf(): string
    {
        if (empty($_SESSION['csrf'])) {
            $_SESSION['csrf'] = bin2hex(random_bytes(32));
        }

        return $_SESSION['csrf'];
    }

    public function validCsrf(?string $token): bool
    {
        return is_string($token)
            && hash_equals((string) ($_SESSION['csrf'] ?? ''), $token);
    }

    public function markCaptchaVerified(): void
    {
        $_SESSION['captcha_verified_at'] = time();
    }

    public function captchaVerified(): bool
    {
        if ($this->userId() !== null) {
            return true;
        }

        $verifiedAt = (int) ($_SESSION['captcha_verified_at'] ?? 0);

        return $verifiedAt > 0 && $verifiedAt >= time() - (86400 * 7); // 7 days for guests
    }
}
