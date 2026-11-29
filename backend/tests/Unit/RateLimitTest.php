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

    public function testChatIsCappedPerDayPerUser(): void
    {
        $limiter = new RateLimit($this->pdo, new Config(['security' => ['trusted_proxies' => []], 'limits' => ['chat_messages_per_day' => 3]]));
        $request = new Request('POST', '/api/v1/chat', ['x-request-id' => 'test'], [], [], null, [], '198.51.100.20');
        for ($i = 0; $i < 3; $i++) {
            $limiter->enforce($request, 'user-a');
        }
        try {
            $limiter->enforce($request, 'user-a');
            self::fail('Expected daily limit exception');
        } catch (Http $exception) {
            self::assertSame(429, $exception->status);
            self::assertSame('DAILY_LIMIT_REACHED', $exception->errorCode);
        }
        // another user (different IP) is not affected
        $limiter->enforce(new Request('POST', '/api/v1/chat', ['x-request-id' => 'test'], [], [], null, [], '198.51.100.21'), 'user-b');
        self::assertTrue(true);
    }

    public function testChatBurstLimitIsTwentyPerMinute(): void
    {
        $limiter = new RateLimit($this->pdo, new Config(['security' => ['trusted_proxies' => []], 'limits' => ['chat_messages_per_day' => 1000]]));
        $request = new Request('POST', '/api/v1/chat', ['x-request-id' => 'test'], [], [], null, [], '198.51.100.30');
        for ($i = 0; $i < 20; $i++) {
            $limiter->enforce($request, 'user-c');
        }
        $this->expectException(Http::class);
        $limiter->enforce($request, 'user-c');
    }

    public function testVoiceTurnsHaveTheirOwnDailyCounter(): void
    {
        $cfg = new Config(['security' => ['trusted_proxies' => []], 'limits' => ['chat_messages_per_day' => 2, 'voice_messages_per_day' => 5, 'rate' => ['chat' => [100, 60], 'voice' => [100, 60]]]]);
        $limiter = new RateLimit($this->pdo, $cfg);
        $text = new Request('POST', '/api/v1/chat', ['x-request-id' => 't'], [], ['message' => 'typed'], null, [], '198.51.100.40');
        $voice = new Request('POST', '/api/v1/chat', ['x-request-id' => 't'], [], ['message' => 'spoken', 'source' => 'voice'], null, [], '198.51.100.40');
        $limiter->enforce($text, 'user-x');
        $limiter->enforce($text, 'user-x');
        try {
            $limiter->enforce($text, 'user-x');
            self::fail('typed messages should be capped at 2 per day');
        } catch (Http $e) {
            self::assertSame('DAILY_LIMIT_REACHED', $e->errorCode);
        }
        // voice is untouched by the typed-message cap, and has its own (bigger) one
        for ($i = 0; $i < 5; $i++) {
            $limiter->enforce($voice, 'user-x');
        }
        $this->expectException(Http::class);
        $limiter->enforce($voice, 'user-x');
    }
}
