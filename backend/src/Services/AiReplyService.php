<?php

declare(strict_types=1);

namespace Tolkora\Services;

use Tolkora\Http\ConcurrentHttpClient;
use Tolkora\Http\HttpClient;

/**
 * Produces the tutor's reply and the correction for one student message, trying the configured models in order:
 * if one is out of quota, overloaded or returns nothing, the next one answers. The reply and the correction are
 * requested at the same time (one round trip). Throws only when every model failed.
 */
final class AiReplyService
{
    public function __construct(
        private readonly ModelPool $pool,
        private readonly GeminiChatService $chat,
        private readonly CorrectionGeneratorService $corrector,
        private readonly HttpClient $http,
        private readonly ?ConcurrentHttpClient $multi = null,
    ) {
    }

    /** @return array{reply:string,correction:?array,model:string} */
    public function reply(string $message, array $history, string $channel = 'text'): array
    {
        $last = null;
        foreach ($this->pool->available($channel) as $model) {
            $results = $this->send([
                $this->chat->request($message, $history, $model),
                $this->corrector->request($message, $model),
            ]);
            if ($results[0] instanceof \Throwable) {
                $last = $results[0];
                $this->pool->reportFailure($model, $last);
                continue;
            }
            try {
                $reply = $this->chat->parse($results[0]);
            } catch (\Throwable $e) {
                $last = $e;
                $this->pool->reportFailure($model, $e);
                continue;
            }
            $correction = null;
            if ($results[1] instanceof \Throwable) {
                // The reply worked but the same model refused the correction (e.g. per-minute quota): skip it next time.
                $this->pool->reportFailure($model, $results[1]);
            } else {
                try {
                    $correction = $this->corrector->parse($results[1]);
                } catch (\Throwable) {
                    $correction = null; // a bad correction is never fatal
                }
            }
            return ['reply' => $reply, 'correction' => $correction, 'model' => $model];
        }
        throw new \RuntimeException('All AI models are unavailable', 0, $last);
    }

    /** Correction only (used by POST /corrections/generate). */
    public function correct(string $content, string $channel = 'text'): ?array
    {
        $last = null;
        foreach ($this->pool->available($channel) as $model) {
            try {
                return $this->corrector->generate($content, $model);
            } catch (\Throwable $e) {
                $last = $e;
                $this->pool->reportFailure($model, $e);
            }
        }
        throw new \RuntimeException('All AI models are unavailable', 0, $last);
    }

    /**
     * @param  list<array{url:string,headers:array,body:array}> $requests
     * @return list<array|\Throwable>
     */
    private function send(array $requests): array
    {
        if ($this->multi !== null) {
            return $this->multi->postJsonMany($requests);
        }
        $out = [];
        foreach ($requests as $req) {
            try {
                $out[] = $this->http->postJson($req['url'], $req['headers'], $req['body']);
            } catch (\Throwable $e) {
                $out[] = $e;
            }
        }
        return $out;
    }
}
