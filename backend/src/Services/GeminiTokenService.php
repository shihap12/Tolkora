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
        $liveModel = (string)$this->config->get('gemini.live_model', 'models/gemini-3.5-transcribe-live');
        if (!str_starts_with($liveModel, 'models/')) {
            $liveModel = 'models/' . $liveModel;
        }
        $startWindow = $now->modify('+' . (int)$this->config->get('limits.token_start_window_seconds', 60) . ' seconds');
        $body = [
            'uses' => 1,
            'expireTime' => $expire->format('Y-m-d\TH:i:s\Z'),
            'newSessionExpireTime' => $startWindow->format('Y-m-d\TH:i:s\Z'),
            'bidiGenerateContentSetup' => [
                'model' => $liveModel,
            ],
        ];
        $result = $this->http->postJson((string)$this->config->get('gemini.token_url'), ['x-goog-api-key: ' . (string)$this->config->get('gemini.api_key')], $body);
        return ['token' => $result['name'],'expires_at' => $expire->format('c'),'request' => $body];
    }
}
