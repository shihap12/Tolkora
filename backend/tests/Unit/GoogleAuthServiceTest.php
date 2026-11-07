<?php

declare(strict_types=1);

namespace Tolkora\Tests\Unit;

use PHPUnit\Framework\TestCase;
use Tolkora\Core\Request;
use Tolkora\Core\Session;
use Tolkora\Exceptions\Http;
use Tolkora\Repositories\UserRepository;
use Tolkora\Services\GoogleAuthService;
use Tolkora\Services\TokenVerifier;

final class GoogleAuthServiceTest extends TestCase
{
    public function testCsrfCookieMismatchIsRejectedBeforeVerification(): void
    {
        $verifier = new class implements TokenVerifier {
            public function verify(string $token): array
            {
                throw new \LogicException('must not verify');
            }
        };
        $users = new class implements UserRepository {
            public function createOrGet(array $identity): array
            {
                throw new \LogicException('must not create');
            }
        };
        $service = new GoogleAuthService($verifier, $users, new Session());
        $request = new Request('POST', '/api/v1/auth/google', [], [], [
            'id_token' => 'token',
            'g_csrf_token' => 'body-token',
        ], null, ['g_csrf_token' => 'cookie-token']);

        $this->expectException(Http::class);
        $this->expectExceptionMessage('CSRF validation failed');
        $service->login($request);
    }
}
