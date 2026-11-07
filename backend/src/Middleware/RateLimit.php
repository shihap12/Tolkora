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
        $group = str_starts_with($request->path, '/api/v1/auth/')
            ? 'auth' : (str_starts_with($request->path, '/api/v1/calls/') || $request->path === '/api/v1/calls/start' ? 'calls' : 'api');
        $limits = ['auth' => [10, 60], 'calls' => [6, 60], 'api' => [120, 60]];
        [$limit, $window] = $limits[$group];
        $now = time();
        $identities = ['ip:' . $this->clientIp($request)];
        if ($user !== null) {
            $identities[] = 'user:' . $user;
        }
        foreach ($identities as $identity) {
            $key = hash('sha256', $group . ':' . $identity);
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
                    continue;
                }
                $retry = max(1, $window - ($now - (int) $row['window_start']));
                if ((int) $row['hits'] >= $limit) {
                    $this->pdo->rollBack();
                    $audit = $this->pdo->prepare('INSERT INTO audit_log(user_id,event) VALUES(?,?)');
                    $audit->execute([$user !== null ? $this->userInternalId($user) : null, 'rate_limit_hit']);
                    header('Retry-After: ' . $retry);
                    throw new Http(
                        'RATE_LIMITED',
                        'Too many requests',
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
