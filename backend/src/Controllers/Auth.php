<?php

declare(strict_types=1);

namespace Tolkora\Controllers;

use Tolkora\Core\Request;
use Tolkora\Core\Response;
use Tolkora\Core\Session;
use Tolkora\Services\GoogleAuthService;
use Tolkora\Services\TurnstileVerifier;
use PDO;

final class Auth
{
    public function __construct(private GoogleAuthService $google, private Session $session, private PDO $pdo, private TurnstileVerifier $turnstile)
    {
    }

    public function google(Request $request, array $params = []): never
    {
        if (!$this->session->captchaVerified()) {
            $this->turnstile->verify(
                (string) ($request->body['cf-turnstile-response'] ?? ''),
                $request->remoteAddress
            );
            $this->session->markCaptchaVerified();
        }
        $result = $this->google->login($request);
        $user = $this->session->userId();
        if ($user !== null) {
            $audit = $this->pdo->prepare('INSERT INTO audit_log(user_id,event) SELECT id,? FROM users WHERE public_id=?');
            $audit->execute(['login', $user]);
        }
        Response::json($result, (string) ($request->headers['x-request-id'] ?? ''));
    }

    public function logout(Request $request, array $params = []): never
    {
        $user = $this->session->userId();
        if ($user !== null) {
            $audit = $this->pdo->prepare('INSERT INTO audit_log(user_id,event) SELECT id,? FROM users WHERE public_id=?');
            $audit->execute(['logout', $user]);
        }
        $this->session->logout();
        Response::json(null, (string) ($request->headers['x-request-id'] ?? ''));
    }
}
