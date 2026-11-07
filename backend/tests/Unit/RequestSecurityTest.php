<?php

declare(strict_types=1);

namespace Tolkora\Tests\Unit;

use PHPUnit\Framework\TestCase;
use Tolkora\Core\{Config, Request, RequestSecurity, Session};
use Tolkora\Exceptions\Http;
use Tolkora\Validators\{Conversation, Message};

final class RequestSecurityTest extends TestCase
{
    protected function tearDown(): void
    {
        unset($_SERVER['REQUEST_METHOD'], $_SERVER['REQUEST_URI'], $_SERVER['CONTENT_TYPE'], $_SERVER['HTTP_CONTENT_TYPE'], $_SERVER['REMOTE_ADDR']);
    }

    public function testOversizedJsonBodyIsRejected(): void
    {
        $_SERVER['REQUEST_METHOD'] = 'POST';
        $_SERVER['REQUEST_URI'] = '/api/v1/messages';
        $_SERVER['HTTP_CONTENT_TYPE'] = 'application/json';
        $_SERVER['CONTENT_TYPE'] = 'application/json';
        $this->expectException(Http::class);
        $this->expectExceptionMessage('too large');
        Request::capture(str_repeat('x', 65537));
    }

    public function testMalformedJsonIsRejected(): void
    {
        $_SERVER['REQUEST_METHOD'] = 'POST';
        $_SERVER['REQUEST_URI'] = '/api/v1/messages';
        $_SERVER['HTTP_CONTENT_TYPE'] = 'application/json';
        $_SERVER['CONTENT_TYPE'] = 'application/json';
        $this->expectException(Http::class);
        $this->expectExceptionMessage('Invalid JSON');
        Request::capture('{');
    }

    public function testHeaderNamesAreNormalizedWithoutHttpPrefix(): void
    {
        $_SERVER['HTTP_CONTENT_TYPE'] = 'application/json';
        $_SERVER['HTTP_X_CSRF_TOKEN'] = 'token';

        $request = Request::capture('{}');

        self::assertSame('application/json', $request->headers['content-type']);
        self::assertSame('token', $request->headers['x-csrf-token']);
    }

    public function testUnknownFieldsAndInjectionPayloadsAreRejected(): void
    {
        $this->expectException(Http::class);
        Conversation::create(['title' => 'ok', 'mode' => 'text', 'is_admin' => true]);
    }

    public function testMessageInjectionPayloadIsRejectedByValidation(): void
    {
        $this->expectException(Http::class);
        Message::create(['role' => 'user', 'source' => 'text', 'content' => "' OR 1=1 --", 'query' => 'DROP TABLE users']);
    }

    public function testInvalidOriginIsRejected(): void
    {
        $request = new Request('POST', '/api/v1/account', [
            'origin' => 'https://evil.example',
            'host' => 'app.example',
        ], [], []);

        $this->expectException(Http::class);
        RequestSecurity::assertOrigin($request, new Config(['security' => ['allowed_origin' => 'https://app.example']]));
    }

    public function testInvalidCsrfIsRejected(): void
    {
        $session = new Session();
        $request = new Request('DELETE', '/api/v1/account', ['x-csrf-token' => 'wrong'], [], []);

        $this->expectException(Http::class);
        RequestSecurity::assertCsrf($request, $session);
    }
}
