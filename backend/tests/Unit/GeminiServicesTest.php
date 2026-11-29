<?php

declare(strict_types=1);

namespace Tolkora\Tests\Unit;

use PHPUnit\Framework\TestCase;
use Tolkora\Core\Config;
use Tolkora\Http\HttpClient;
use Tolkora\Services\GeminiChatService;
use Tolkora\Services\CorrectionGeneratorService;

final class GeminiServicesTest extends TestCase
{
    public function testChatReturnsReply(): void
    {
        $config = new Config([
            'gemini' => [
                'api_key' => 'test-key',
                'chat_model' => 'gemini-2.5-flash-lite',
                'system_instruction' => 'Test system instruction',
            ],
        ]);

        $mockHttp = new class implements HttpClient {
            public function postJson(string $url, array $headers, array $body): array
            {
                return [
                    'candidates' => [
                        [
                            'content' => [
                                'parts' => [
                                    ['text' => 'Hello there! How are you doing today?'],
                                ],
                            ],
                        ],
                    ],
                ];
            }
        };

        $service = new GeminiChatService($config, $mockHttp);
        $reply = $service->chat('Hi');

        $this->assertSame('Hello there! How are you doing today?', $reply);
    }

    public function testCorrectionGeneratorParsesJsonCorrectly(): void
    {
        $config = new Config([
            'gemini' => [
                'api_key' => 'test-key',
                'chat_model' => 'gemini-2.5-flash-lite',
            ],
        ]);

        $mockHttp = new class implements HttpClient {
            public function postJson(string $url, array $headers, array $body): array
            {
                return [
                    'candidates' => [
                        [
                            'content' => [
                                'parts' => [
                                    ['text' => '{"original":"I goes","corrected":"I go","explanation":"Subject-verb agreement."}'],
                                ],
                            ],
                        ],
                    ],
                ];
            }
        };

        $service = new CorrectionGeneratorService($config, $mockHttp);
        $result = $service->generate('I goes to school');

        $this->assertNotNull($result);
        $this->assertSame('I goes', $result['original']);
        $this->assertSame('I go', $result['corrected']);
        $this->assertSame('Subject-verb agreement.', $result['explanation']);
    }

    public function testCorrectionGeneratorReturnsNullWhenNoMistake(): void
    {
        $config = new Config([
            'gemini' => [
                'api_key' => 'test-key',
                'chat_model' => 'gemini-2.5-flash-lite',
            ],
        ]);

        $mockHttp = new class implements HttpClient {
            public function postJson(string $url, array $headers, array $body): array
            {
                return [
                    'candidates' => [
                        [
                            'content' => [
                                'parts' => [
                                    ['text' => 'null'],
                                ],
                            ],
                        ],
                    ],
                ];
            }
        };

        $service = new CorrectionGeneratorService($config, $mockHttp);
        $result = $service->generate('I go to school');

        $this->assertNull($result);
    }
}
