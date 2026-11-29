<?php

declare(strict_types=1);

namespace Tolkora\Middleware;

use PDO;
use Tolkora\Core\Config;
use Tolkora\Core\Request;
use Tolkora\Exceptions\Http;

final class RateLimit
{
    public function __construct(private PDO $pdo, private Config $config)
    {
    }

    public function enforce(Request $request, ?string $user): void
    {
        $path = $request->path;
        $isAi = $path === '/api/v1/chat' || $path === '/api/v1/corrections/generate';
        // Spoken turns (sent by the voice call) are counted separately from typed messages.
        $isVoice = $path === '/api/v1/chat' && (($request->body['source'] ?? '') === 'voice');
        $group = str_starts_with($path, '/api/v1/auth/')
            ? 'auth' : (str_starts_with($path, '/api/v1/calls/') || $path === '/api/v1/calls/start' ? 'calls' : ($isVoice ? 'voice' : ($isAi ? 'chat' : 'api')));
        $defaults = ['auth' => [10, 60], 'calls' => [6, 60], 'chat' => [20, 60], 'voice' => [30, 60], 'api' => [120, 60]];
        [$limit, $window] = (array) $this->config->get('limits.rate.' . $group, $defaults[$group]);
        if ($user === null) {
            // Anonymous traffic is limited per IP.
            $this->hit($group, 'ip:' . $this->clientIp($request), (int) $limit, (int) $window, null);
        } else {
            // Signed-in traffic is limited per account only. Counting the IP as well would make users behind one
            // NAT (school, office, mobile carrier) block each other, and costs one more database write per request.
            // The sign-in endpoints (group "auth") are still limited per IP.
            if ($group === 'auth') {
                $this->hit($group, 'ip:' . $this->clientIp($request), (int) $limit, (int) $window, $user);
            }
            $this->hit($group, 'user:' . $user, (int) $limit, (int) $window, $user);
        }
        // Daily cap per user on Gemini-backed text endpoints (protects the API bill).
        if ($isAi && $user !== null) {
            if ($isVoice) {
                $this->hit('voice-day', 'user:' . $user, (int) $this->config->get('limits.voice_messages_per_day', 2000), 86400, $user);
            } else {
                $this->hit('chat-day', 'user:' . $user, (int) $this->config->get('limits.chat_messages_per_day', 300), 86400, $user);
            }
        }
    }

    private function hit(string $group, string $identity, int $limit, int $window, ?string $user): void
    {
        $now = time();
        $key = hash('sha256', $group . ':' . $identity);
        if ($this->pdo->getAttribute(PDO::ATTR_DRIVER_NAME) === 'mysql') {
            $this->hitAtomic($group, $key, $limit, $window, $user, $now);
            return;
        }
        $this->pdo->beginTransaction();
        try {
            $lock = $this->pdo->getAttribute(PDO::ATTR_DRIVER_NAME) === 'mysql' ? ' FOR UPDATE' : '';
            $select = $this->pdo->prepare('SELECT window_start,hits FROM rate_limits WHERE bucket=?' . $lock);
            $select->execute([$key]);
            $row = $select->fetch();
            if (!$row || $now - (int) $row['window_start'] >= $window) {
                $write = $this->pdo->prepare('REPLACE INTO rate_limits(bucket,window_start,hits) VALUES(?,?,1)');
                $write->execute([$key, $now]);
                $this->pdo->commit();
                return;
            }
            $retry = max(1, $window - ($now - (int) $row['window_start']));
            if ((int) $row['hits'] >= $limit) {
                $this->pdo->rollBack();
                $audit = $this->pdo->prepare('INSERT INTO audit_log(user_id,event) VALUES(?,?)');
                $audit->execute([$user !== null ? $this->userInternalId($user) : null, 'rate_limit_hit']);
                header('Retry-After: ' . $retry);
                throw new Http(
                    str_ends_with($group, '-day') ? 'DAILY_LIMIT_REACHED' : 'RATE_LIMITED',
                    str_ends_with($group, '-day') ? 'Daily message limit reached' : 'Too many requests',
                    429,
                    ['retry_after' => $retry]
                );
            }

            $write = $this->pdo->prepare('UPDATE rate_limits SET hits=hits+1 WHERE bucket=?');
            $write->execute([$key]);
            $this->pdo->commit();
        } catch (\Throwable $exception) {
            if ($this->pdo->inTransaction()) {
                $this->pdo->rollBack();
            }
            throw $exception;
        }
    }

    /** MySQL/MariaDB: a single atomic upsert (no explicit transaction, no row lock held between statements). */
    private function hitAtomic(string $group, string $key, int $limit, int $window, ?string $user, int $now): void
    {
        $cutoff = $now - $window;
        $up = $this->pdo->prepare(
            'INSERT INTO rate_limits(bucket,window_start,hits) VALUES(?,?,1)
             ON DUPLICATE KEY UPDATE hits=IF(window_start<=?,1,hits+1), window_start=IF(window_start<=?,?,window_start)'
        );
        $up->execute([$key, $now, $cutoff, $cutoff, $now]);
        $sel = $this->pdo->prepare('SELECT hits,window_start FROM rate_limits WHERE bucket=?');
        $sel->execute([$key]);
        $row = $sel->fetch();
        if (!$row || (int) $row['hits'] <= $limit) {
            return;
        }
        $retry = max(1, $window - ($now - (int) $row['window_start']));
        if ((int) $row['hits'] === $limit + 1) {
            // log only the first blocked request of a window, not every one (an attack must not flood the audit table)
            $audit = $this->pdo->prepare('INSERT INTO audit_log(user_id,event) VALUES(?,?)');
            $audit->execute([$user !== null ? $this->userInternalId($user) : null, 'rate_limit_hit']);
        }
        header('Retry-After: ' . $retry);
        throw new Http(
            str_ends_with($group, '-day') ? 'DAILY_LIMIT_REACHED' : 'RATE_LIMITED',
            str_ends_with($group, '-day') ? 'Daily message limit reached' : 'Too many requests',
            429,
            ['retry_after' => $retry]
        );
    }

    private function userInternalId(string $publicId): ?int
    {
        $query = $this->pdo->prepare('SELECT id FROM users WHERE public_id=?');
        $query->execute([$publicId]);
        $value = $query->fetchColumn();
        return $value === false ? null : (int) $value;
    }

    private function clientIp(Request $request): string
    {
        $peer = $request->remoteAddress;
        $trusted = (array) $this->config->get('security.trusted_proxies', []);
        if (in_array($peer, $trusted, true)) {
            $forwarded = $request->headers['x-forwarded-for'] ?? $request->headers['cf-connecting-ip'] ?? '';
            if ($forwarded !== '') {
                return trim(explode(',', $forwarded)[0]);
            }
        }
        return $peer;
    }
}
