<?php

declare(strict_types=1);

namespace Tolkora\Controllers;

use Tolkora\Core\{Request, Response, Session};
use Tolkora\Services\TurnstileVerifier;

final class Captcha
{
    public function __construct(private Session $session, private TurnstileVerifier $verifier)
    {
    }

    public function verify(Request $request, array $params = []): never
    {
        $this->verifier->verify(
            (string) ($request->body['cf-turnstile-response'] ?? ''),
            $request->remoteAddress
        );
        $this->session->markCaptchaVerified();
        Response::json(['verified' => true], (string) ($request->headers['x-request-id'] ?? ''));
    }

    public function status(Request $request, array $params = []): never
    {
        Response::json(['verified' => $this->session->captchaVerified()], (string) ($request->headers['x-request-id'] ?? ''));
    }
}
