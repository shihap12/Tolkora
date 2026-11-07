<?php

declare(strict_types=1);

namespace Tolkora\Core;

final class Session
{
    public function start(): void
    {
        if (session_status() === PHP_SESSION_ACTIVE) {
            return;
        }

        $secure = !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off';
        session_name('tolkora_sid');
        session_set_cookie_params([
            'secure' => $secure,
            'httponly' => true,
            'samesite' => 'Lax',
            'path' => '/',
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
        $_SESSION = [];
        if (ini_get('session.use_cookies')) {
            $params = session_get_cookie_params();
            setcookie(session_name(), '', [
                'expires' => 1,
                'path' => $params['path'],
                'secure' => (bool) $params['secure'],
                'httponly' => true,
                'samesite' => 'Lax',
            ]);
        }
        session_destroy();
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
        $verifiedAt = (int) ($_SESSION['captcha_verified_at'] ?? 0);

        return $verifiedAt > 0 && $verifiedAt >= time() - 1800;
    }
}
