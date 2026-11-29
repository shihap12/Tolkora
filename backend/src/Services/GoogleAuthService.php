<?php

declare(strict_types=1);

namespace Tolkora\Services;

use Tolkora\Core\Request;
use Tolkora\Core\Session;
use Tolkora\Exceptions\Http;
use Tolkora\Repositories\UserRepository;

final class GoogleAuthService
{
    public function __construct(private TokenVerifier $verifier, private UserRepository $users, private Session $session)
    {
    }

    public function login(Request $request): array
    {
        foreach ($request->body as $field => $_) {
            if (!in_array($field, ['id_token', 'g_csrf_token', 'cf-turnstile-response'], true)) {
                throw new Http('VALIDATION_ERROR', 'Unknown field', 422, ['field' => $field]);
            }
        }
        $token = $request->body['id_token'] ?? null;
        $csrf = $request->body['g_csrf_token'] ?? null;
        $sessionCsrfValid = $this->session->validCsrf($request->headers['x-csrf-token'] ?? null);
        $googleCsrfValid = is_string($csrf)
            && $csrf !== ''
            && hash_equals((string) ($request->cookies['g_csrf_token'] ?? ''), $csrf);
        if (
            !is_string($token) || $token === ''
            || (!$sessionCsrfValid && !$googleCsrfValid)
        ) {
            throw new Http('CSRF_INVALID', 'CSRF validation failed', 403);
        }
        $user = $this->users->createOrGet($this->verifier->verify($token));
        $this->session->login((string) $user['public_id']);
        return ['id' => $user['public_id'], 'email' => $user['email'], 'name' => $user['name'], 'picture' => $user['picture_url']];
    }
}
