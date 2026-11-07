<?php

declare(strict_types=1);

namespace Tolkora\Tests\Unit;

use PHPUnit\Framework\TestCase;
use Tolkora\Core\{Clock,Config};
use Tolkora\Http\HttpClient;
use Tolkora\Services\GeminiTokenService;

final class GeminiTokenServiceTest extends TestCase
{
    public function testRequestUsesRestrictedTextLiveConfiguration(): void
    {
        $client = new class implements HttpClient {
            public array $body = [];
            public function postJson(string $url, array $headers, array $body): array
            {
                $this->body = [$url, $headers, $body];
                return ['name' => 'ephemeral-token'];
            }
        };
        $config = new Config(['gemini' => ['api_key' => 'key', 'token_url' => 'https://generativelanguage.googleapis.com/v1beta/auth_tokens', 'live_model' => 'configured-model'], 'limits' => ['token_expiry_seconds' => 300, 'token_start_window_seconds' => 60]]);
        $result = (new GeminiTokenService($config, $client, new Clock()))->mint();
        self::assertSame('ephemeral-token', $result['token']);
        self::assertSame('https://generativelanguage.googleapis.com/v1beta/auth_tokens', $client->body[0]);
        self::assertSame(['x-goog-api-key: key'], $client->body[1]);
        self::assertSame(1, $client->body[2]['uses']);
        self::assertSame('configured-model', $client->body[2]['liveConnectConstraints']['model']);
        self::assertSame(['TEXT'], $client->body[2]['liveConnectConstraints']['config']['responseModalities']);
        self::assertSame(['languageCode' => 'en'], $client->body[2]['liveConnectConstraints']['config']['inputAudioTranscription']);
    }
}
