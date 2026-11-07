<?php

declare(strict_types=1);

namespace Tolkora\Services;

use Tolkora\Core\{Clock,Config};
use Tolkora\Http\HttpClient;

final class GeminiTokenService
{
    public function __construct(private Config $config, private HttpClient $http, private Clock $clock)
    {
    }
    public function mint(): array
    {

        $now = $this->clock->now();
        $expire = $now->modify('+' . (int)$this->config->get('limits.token_expiry_seconds', 300) . ' seconds');
        $new = $now->modify('+' . (int)$this->config->get('limits.token_start_window_seconds', 60) . ' seconds');
        $body = ['uses' => 1,'expireTime' => $expire->format('Y-m-d\TH:i:s\Z'),'newSessionExpireTime' => $new->format('Y-m-d\TH:i:s\Z'),'liveConnectConstraints' => [
            'model' => $this->config->get('gemini.live_model'),'config' => [
                'responseModalities' => ['TEXT'],'inputAudioTranscription' => ['languageCode' => 'en'],
            ],
        ]];
        $result = $this->http->postJson((string)$this->config->get('gemini.token_url'), ['x-goog-api-key: ' . (string)$this->config->get('gemini.api_key')], $body);
        return ['token' => $result['name'],'expires_at' => $expire->format('c'),'request' => $body];
    }
}
