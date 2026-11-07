<?php

declare(strict_types=1);

namespace Tolkora\Tests\Unit;

use PDO;
use PHPUnit\Framework\TestCase;
use Tolkora\Core\{Config, Request};
use Tolkora\Exceptions\Http;
use Tolkora\Middleware\RateLimit;

final class RateLimitTest extends TestCase
{
    private PDO $pdo;

    protected function setUp(): void
    {
        if (!in_array('sqlite', PDO::getAvailableDrivers(), true)) {
            self::markTestSkipped('pdo_sqlite is not installed');
        }
        $this->pdo = new PDO('sqlite::memory:', null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
        $this->pdo->exec('CREATE TABLE rate_limits(bucket TEXT PRIMARY KEY, window_start INTEGER NOT NULL, hits INTEGER NOT NULL)');
        $this->pdo->exec('CREATE TABLE audit_log(id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NULL, event TEXT NOT NULL)');
        $this->pdo->exec('CREATE TABLE users(id INTEGER PRIMARY KEY, public_id TEXT UNIQUE)');
    }

    public function testAuthLimitReturns429AndRetryAfter(): void
    {
        $limiter = new RateLimit($this->pdo, new Config(['security' => ['trusted_proxies' => []]]));
        $request = new Request('POST', '/api/v1/auth/google', ['x-request-id' => 'test'], [], [], null, [], '198.51.100.10');
        for ($i = 0; $i < 10; $i++) {
            $limiter->enforce($request, null);
        }
        try {
            $limiter->enforce($request, null);
            self::fail('Expected rate limit exception');
        } catch (Http $exception) {
            self::assertSame(429, $exception->status);
            self::assertSame('RATE_LIMITED', $exception->errorCode);
            self::assertGreaterThan(0, $exception->details['retry_after']);
        }
    }

    public function testForwardedForIsAcceptedOnlyFromTrustedProxy(): void
    {
        $limiter = new RateLimit($this->pdo, new Config(['security' => ['trusted_proxies' => ['10.0.0.1']]]));
        $method = new \ReflectionMethod($limiter, 'clientIp');
        $method->setAccessible(true);
        $spoofed = new Request('GET', '/api/v1/me', ['x-forwarded-for' => '203.0.113.8'], [], [], null, [], '198.51.100.1');
        $trusted = new Request('GET', '/api/v1/me', ['x-forwarded-for' => '203.0.113.8'], [], [], null, [], '10.0.0.1');
        self::assertSame('198.51.100.1', $method->invoke($limiter, $spoofed));
        self::assertSame('203.0.113.8', $method->invoke($limiter, $trusted));
    }
}
