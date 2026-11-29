<?php

declare(strict_types=1);

namespace Tolkora\Services;

use PDO;
use Tolkora\Core\Config;
use Tolkora\Http\HttpStatusException;

/**
 * The ordered list of text models (GEMINI_CHAT_MODELS) and which of them are "cooling down".
 *
 * When a model fails (quota used up, overloaded, not found ...) it is skipped for a while so the next requests go
 * straight to the next model instead of waiting for the failure again. The cool-down is stored in the database
 * (table rate_limits, bucket "model-down:<model>", window_start = the time it comes back) so every PHP worker agrees.
 */
final class ModelPool
{
    public function __construct(private PDO $pdo, private Config $config)
    {
    }

    /** @return list<string> every configured model, in priority order */
    public function configured(string $channel = 'text'): array
    {
        $key = $channel === 'voice' ? 'gemini.voice_models' : 'gemini.chat_models';
        $list = (array) $this->config->get($key, []);
        if ($list === []) {
            $list = (array) $this->config->get('gemini.chat_models', []);
        }
        $models = array_values(array_unique(array_filter(
            array_map('trim', $list),
            static fn ($m): bool => $m !== ''
        )));
        if ($models === []) {
            $models = [(string) $this->config->get('gemini.chat_model', 'gemini-3.5-flash-lite')];
        }
        return $models;
    }

    /** @return list<string> models to try now, best first. If all are cooling down, all are returned (stale cool-downs) */
    public function available(string $channel = 'text'): array
    {
        $models = $this->configured($channel);
        try {
            $up = array_values(array_filter($models, fn (string $m): bool => !$this->isDown($m)));
        } catch (\Throwable) {
            return $models; // never let bookkeeping break a chat
        }
        return $up !== [] ? $up : $models;
    }

    public function isDown(string $model): bool
    {
        $s = $this->pdo->prepare('SELECT window_start FROM rate_limits WHERE bucket=?');
        $s->execute([$this->bucket($model)]);
        $until = $s->fetchColumn();
        return $until !== false && (int) $until > time();
    }

    public function reportFailure(string $model, \Throwable $e): void
    {
        $seconds = $this->cooldownSeconds($e);
        error_log(sprintf('AI model %s failed (%s), skipping it for %ds', $model, $e instanceof HttpStatusException ? 'HTTP ' . $e->status : get_class($e), $seconds));
        try {
            $this->pdo->prepare('REPLACE INTO rate_limits(bucket,window_start,hits) VALUES(?,?,0)')
                ->execute([$this->bucket($model), time() + $seconds]);
        } catch (\Throwable) {
            // bookkeeping only
        }
    }

    public function cooldownSeconds(\Throwable $e): int
    {
        if (!$e instanceof HttpStatusException) {
            return 120; // empty / malformed answer
        }
        $body = strtolower($e->body);
        return match (true) {
            $e->status === 429 => (str_contains($body, 'perday') || str_contains($body, 'per day') || str_contains($body, 'daily')) ? 1800 : 60,
            $e->status === 404 => 3600,
            $e->status === 401, $e->status === 403 => 300,
            $e->status === 0, $e->status === 408, $e->status >= 500 => 45,
            default => 120,
        };
    }

    private function bucket(string $model): string
    {
        return hash('sha256', 'model-down:' . $model);
    }
}
