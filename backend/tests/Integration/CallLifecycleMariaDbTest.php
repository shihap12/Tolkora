<?php

declare(strict_types=1);

namespace Tolkora\Tests\Integration;

use PDO;
use PHPUnit\Framework\TestCase;
use Tolkora\Core\{Clock, Config, Ulid};
use Tolkora\Exceptions\Http;
use Tolkora\Http\HttpClient;
use Tolkora\Services\{CallLifecycle, GeminiTokenService};

final class CallLifecycleMariaDbTest extends TestCase
{
    private PDO $pdo;
    private string $userPublicId;

    protected function setUp(): void
    {
        $host = getenv('DB_HOST') ?: '127.0.0.1';
        $port = (int) (getenv('DB_PORT') ?: 3306);
        $name = getenv('DB_NAME') ?: 'tolkora';
        $user = getenv('DB_USER') ?: 'root';
        $pass = getenv('DB_PASS') ?: '';
        $this->pdo = new PDO(
            sprintf('mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4', $host, $port, $name),
            $user,
            $pass,
            [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]
        );
        $this->pdo->exec('DELETE FROM global_usage_daily WHERE usage_date = CURRENT_DATE');
        $this->userPublicId = Ulid::generate();
        $statement = $this->pdo->prepare(
            'INSERT INTO users(public_id,google_sub,email,name) VALUES(?,?,?,?)'
        );
        $statement->execute([
            $this->userPublicId,
            'integration-' . bin2hex(random_bytes(8)),
            'integration@example.test',
            'Integration User',
        ]);
    }

    protected function tearDown(): void
    {
        $statement = $this->pdo->prepare('DELETE FROM users WHERE public_id = ?');
        $statement->execute([$this->userPublicId]);
    }

    public function testIdempotencyAndGlobalBudgetAreEnforcedByMariaDb(): void
    {
        $config = new Config([
            'app' => ['calls_enabled' => true],
            'gemini' => ['live_model' => 'test-model'],
            'limits' => [
                'free_seconds_per_period' => 100,
                'max_call_seconds_per_segment' => 60,
                'global_daily_budget_seconds' => 60,
                'token_expiry_seconds' => 300,
                'token_start_window_seconds' => 60,
            ],
        ]);
        $http = new class implements HttpClient {
            public function postJson(string $url, array $headers, array $body): array
            {
                return ['name' => 'test-token'];
            }
        };
        $service = new CallLifecycle(
            $this->pdo,
            $config,
            new Clock(),
            new GeminiTokenService($config, $http, new Clock())
        );

        $first = $service->start($this->userPublicId, 'integration-start', 60);
        $second = $service->start($this->userPublicId, 'integration-start', 60);
        self::assertSame($first, $second);

        $this->expectException(Http::class);
        $this->expectExceptionMessage('Daily call budget exceeded');
        $service->start($this->userPublicId, 'integration-over-budget', 1);
    }
}
