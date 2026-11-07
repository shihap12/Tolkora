<?php

declare(strict_types=1);

namespace Tolkora\Controllers;

use Tolkora\Core\Request;
use Tolkora\Core\Response;
use Tolkora\Core\Session;
use Tolkora\Services\GoogleAuthService;

final class Auth
{
    public function __construct(private GoogleAuthService $google, private Session $session)
    {
    }

    public function google(Request $request, array $params = []): never
    {
        Response::json($this->google->login($request), (string) ($request->headers['x-request-id'] ?? ''));
    }

    public function logout(Request $request, array $params = []): never
    {
        $this->session->logout();
        Response::json(null, (string) ($request->headers['x-request-id'] ?? ''));
    }
}
