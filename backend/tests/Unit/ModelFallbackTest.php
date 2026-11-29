<?php

declare(strict_types=1);

namespace Tolkora\Tests\Unit;

use PDO;
use PHPUnit\Framework\TestCase;
use Tolkora\Core\Config;
use Tolkora\Http\{HttpClient, HttpStatusException};
use Tolkora\Services\{AiReplyService, CorrectionGeneratorService, GeminiChatService, ModelPool};

final class ModelFallbackTest extends TestCase
{
    private PDO $pdo;
    private Config $config;

    protected function setUp(): void
    {
        if (!in_array('sqlite', PDO::getAvailableDrivers(), true)) {
            self::markTestSkipped('pdo_sqlite is not installed');
        }
        $this->pdo = new PDO('sqlite::memory:', null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
        $this->pdo->exec('CREATE TABLE rate_limits(bucket TEXT PRIMARY KEY, window_start INTEGER NOT NULL, hits INTEGER NOT NULL)');
        $this->config = new Config(['gemini' => [
            'api_key' => 'k',
            'chat_models' => ['model-a', 'model-b', 'model-c'],
            'voice_models' => ['model-v', 'model-b', 'model-c'],
            'chat_model' => 'model-a',
            'system_instruction' => 'be nice',
        ]]);
    }

    /** Fake Gemini: behaviour per model name, and a record of which models were called. */
    private function fakeHttp(array $behaviour, array &$calls): HttpClient
    {
        return new class ($behaviour, $calls) implements HttpClient {
            public function __construct(private array $behaviour, private array &$calls)
            {
            }

            public function postJson(string $url, array $headers, array $body): array
            {
                preg_match('#/models/([^:]+):generateContent#', $url, $m);
                $model = $m[1];
                $isCorrection = str_contains(json_encode($body), 'JSON');
                $this->calls[] = $model . ($isCorrection ? ':correction' : ':chat');
                $b = $this->behaviour[$model] ?? 'ok';
                if ($b === 'quota-day') {
                    throw new HttpStatusException(429, '{"error":{"details":[{"quotaId":"GenerateRequestsPerDayPerProjectPerModel"}]}}');
                }
                if ($b === 'busy') {
                    throw new HttpStatusException(503, 'high demand');
                }
                if ($b === 'empty') {
                    return ['candidates' => [['content' => ['parts' => [['text' => '']]]]]];
                }
                if ($b === 'correction-429' && $isCorrection) {
                    throw new HttpStatusException(429, 'rate');
                }
                $text = $isCorrection ? 'null' : 'Reply from ' . $model;
                return ['candidates' => [['content' => ['parts' => [['text' => $text]]]]]];
            }
        };
    }

    private function service(array $behaviour, array &$calls): AiReplyService
    {
        $http = $this->fakeHttp($behaviour, $calls);
        return new AiReplyService(
            new ModelPool($this->pdo, $this->config),
            new GeminiChatService($this->config, $http),
            new CorrectionGeneratorService($this->config, $http),
            $http
        );
    }

    public function testFirstModelAnswersWhenHealthy(): void
    {
        $calls = [];
        $r = $this->service([], $calls)->reply('hi', []);
        self::assertSame('model-a', $r['model']);
        self::assertSame('Reply from model-a', $r['reply']);
        self::assertSame(['model-a:chat', 'model-a:correction'], $calls);
    }

    public function testFallsBackWhenFirstModelHasNoQuota(): void
    {
        $calls = [];
        $r = $this->service(['model-a' => 'quota-day'], $calls)->reply('hi', []);
        self::assertSame('model-b', $r['model']);
        self::assertSame('Reply from model-b', $r['reply']);
    }

    public function testFallsThroughSeveralFailuresAndEmptyAnswers(): void
    {
        $calls = [];
        $r = $this->service(['model-a' => 'busy', 'model-b' => 'empty'], $calls)->reply('hi', []);
        self::assertSame('model-c', $r['model']);
    }

    public function testFailedModelIsSkippedByLaterRequests(): void
    {
        $calls = [];
        $svc = $this->service(['model-a' => 'quota-day'], $calls);
        $svc->reply('one', []);
        $calls = [];
        $svc->reply('two', []);
        self::assertSame(['model-b:chat', 'model-b:correction'], $calls, 'model-a must not be called again while cooling down');
    }

    public function testDailyQuotaCooldownIsLongerThanPerMinute(): void
    {
        $pool = new ModelPool($this->pdo, $this->config);
        $daily = $pool->cooldownSeconds(new HttpStatusException(429, 'quotaId PerDay'));
        $minute = $pool->cooldownSeconds(new HttpStatusException(429, 'rate limit'));
        self::assertGreaterThan($minute, $daily);
        self::assertSame(45, $pool->cooldownSeconds(new HttpStatusException(503)));
        self::assertSame(45, $pool->cooldownSeconds(new HttpStatusException(0)));
        self::assertSame(3600, $pool->cooldownSeconds(new HttpStatusException(404)));
    }

    public function testAllModelsDownThrowsButStillTriesThemAll(): void
    {
        $calls = [];
        $svc = $this->service(['model-a' => 'busy', 'model-b' => 'busy', 'model-c' => 'busy'], $calls);
        try {
            $svc->reply('hi', []);
            self::fail('expected an exception');
        } catch (\RuntimeException $e) {
            self::assertStringContainsString('unavailable', $e->getMessage());
        }
        self::assertCount(6, $calls);
        // every model is now cooling down, yet the next request still tries them (they may have recovered)
        $calls = [];
        try {
            $svc->reply('again', []);
        } catch (\RuntimeException) {
        }
        self::assertNotEmpty($calls);
    }

    public function testReplyIsKeptWhenOnlyTheCorrectionIsRefused(): void
    {
        $calls = [];
        $r = $this->service(['model-a' => 'correction-429'], $calls)->reply('hi', []);
        self::assertSame('model-a', $r['model']);
        self::assertSame('Reply from model-a', $r['reply']);
        self::assertNull($r['correction']);
        $calls = [];
        $this->service(['model-a' => 'correction-429'], $calls)->reply('next', []);
        self::assertSame('model-b', $calls[0] === 'model-b:chat' ? 'model-b' : $calls[0], 'the refusing model is skipped next time');
    }

    public function testConfiguredFallsBackToSingleChatModel(): void
    {
        $pool = new ModelPool($this->pdo, new Config(['gemini' => ['chat_model' => 'only-one']]));
        self::assertSame(['only-one'], $pool->configured());
    }

    public function testVoiceAndTextUseTheirOwnModelOrder(): void
    {
        $calls = [];
        $svc = $this->service([], $calls);
        $text = $svc->reply('hi', [], 'text');
        $voice = $svc->reply('hi', [], 'voice');
        self::assertSame('model-a', $text['model']);
        self::assertSame('model-v', $voice['model']);
    }

    public function testVoiceFallsBackWithoutDisturbingTheTextList(): void
    {
        $calls = [];
        $svc = $this->service(['model-v' => 'quota-day'], $calls);
        self::assertSame('model-b', $svc->reply('spoken', [], 'voice')['model']);
        self::assertSame('model-a', $svc->reply('typed', [], 'text')['model'], 'text still starts with its own first model');
    }

    public function testVoiceListFallsBackToTextListWhenNotConfigured(): void
    {
        $pool = new ModelPool($this->pdo, new Config(['gemini' => ['chat_models' => ['x', 'y']]]));
        self::assertSame(['x', 'y'], $pool->configured('voice'));
    }
}
