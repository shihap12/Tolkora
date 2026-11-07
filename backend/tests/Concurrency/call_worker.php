<?php

declare(strict_types=1);

require dirname(__DIR__, 2) . '/vendor/autoload.php';

use Tolkora\Core\{Clock, Config, Env};
use Tolkora\Services\{CallLifecycle, GeminiTokenService, HttpClient};

Env::load(dirname(__DIR__, 2) . '/.env');
$user = $argv[1] ?? '';
$key = $argv[2] ?? '';
$pdo = new PDO(
    'mysql:host=127.0.0.1;port=3306;dbname=tolkora;charset=utf8mb4',
    'root',
    '',
    [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]
);
$config = new Config([
    'app' => ['calls_enabled' => true],
    'gemini' => ['live_model' => 'test-model'],
    'limits' => [
        'free_seconds_per_month' => 60,
        'max_call_seconds_per_segment' => 60,
        'global_daily_budget_seconds' => 60,
        'token_expiry_seconds' => 300,
        'token_start_window_seconds' => 60,
    ],
]);
$http = new class implements HttpClient {
    public function postJson(string $url, array $headers, array $body): array
    {
        return ['name' => 'concurrency-token'];
    }
};

try {
    $result = (new CallLifecycle(
        $pdo,
        $config,
        new Clock(),
        new GeminiTokenService($config, $http, new Clock())
    ))->start($user, $key, 40);
    echo json_encode(['ok' => true, 'result' => $result], JSON_THROW_ON_ERROR);
} catch (Throwable $exception) {
    echo json_encode([
        'ok' => false,
        'code' => $exception instanceof \Tolkora\Exceptions\Http
            ? $exception->errorCode
            : 'UNEXPECTED',
    ], JSON_THROW_ON_ERROR);
}
