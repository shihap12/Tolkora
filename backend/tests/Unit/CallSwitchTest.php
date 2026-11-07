<?php

declare(strict_types=1);

namespace Tolkora\Tests\Unit;

use PHPUnit\Framework\TestCase;
use Tolkora\Core\{Clock, Config};
use Tolkora\Exceptions\Http;
use Tolkora\Http\HttpClient;
use Tolkora\Services\{CallLifecycle, GeminiTokenService};

final class CallSwitchTest extends TestCase
{
    public function testCallsAreDisabledBeforeDatabaseWork(): void
    {
        $pdo = (new \ReflectionClass(\PDO::class))->newInstanceWithoutConstructor();
        $config = new Config([
            'app' => ['calls_enabled' => false],
            'limits' => ['max_call_seconds_per_segment' => 540],
        ]);
        $http = new class implements HttpClient {
            public function postJson(string $url, array $headers, array $body): array
            {
                return [];
            }
        };
        $service = new CallLifecycle(
            $pdo,
            $config,
            new Clock(),
            new GeminiTokenService($config, $http, new Clock())
        );
        $this->expectException(Http::class);
        $this->expectExceptionMessage('Voice calls are temporarily unavailable');
        $service->start('user', null, 60);
    }
}
