<?php

declare(strict_types=1);

namespace Tolkora\Services;

use PDO;
use Tolkora\Core\{Clock,Config,Ulid};
use Tolkora\Exceptions\Http;

final class CallLifecycle
{
    public function __construct(private PDO $pdo, private Config $config, private Clock $clock, private GeminiTokenService $tokens)
    {
    }

    public function start(string $userId, ?string $key, int $seconds): array
    {

        $this->enabled();
        $this->requireIdempotencyKey($key);
        $seconds = $this->seconds($seconds);
        $endpoint = '/calls/start';
        if ($key !== null && ($old = $this->idempotent($userId, $key, $endpoint)) !== null) {
            return $old;
        }
        $now = $this->clock->now();
        $date = $now->format('Y-m-d');
        $this->pdo->beginTransaction();
        try {
            $uid = $this->lockUser($userId);
            if ($key !== null && ($old = $this->idempotent($userId, $key, $endpoint)) !== null) {
                $this->pdo->commit();
                return $old;
            }
            if ($key !== null && !$this->claimIdempotency($userId, $key, $endpoint)) {
                throw new Http('IDEMPOTENCY_IN_PROGRESS', 'A request with this idempotency key is in progress', 409);
            }
            $this->ensureAllowance($uid, $now);
            $balance = $this->ledgerBalance($uid, $now);
            if ($balance < $seconds) {
                throw new Http('QUOTA_EXCEEDED', 'Monthly call quota exceeded', 429, ['remaining_seconds' => max(0, $balance)]);
            }
            $this->lockGlobal($date, $seconds);
            $public = Ulid::generate();
            $q = $this->pdo->prepare("INSERT INTO call_sessions(public_id,user_id,status,reserved_seconds,started_at) VALUES(:public,:uid,'active',:seconds,:started)");
            $q->execute(['public' => $public,'uid' => $uid,'seconds' => $seconds,'started' => $now->format('Y-m-d H:i:s')]);
            $id = (int)$this->pdo->lastInsertId();
            $this->entry($uid, $id, 'reserve', -$seconds);
            $this->pdo->commit();
        } catch (\Throwable $e) {
            if ($this->pdo->inTransaction()) {
                $this->pdo->rollBack();
            }
            throw $e;
        }
        try {
            $token = $this->tokens->mint();
        } catch (\Throwable $e) {
            $this->settleByPublic($userId, $public, true);
            throw new Http('TOKEN_UNAVAILABLE', 'Call token unavailable', 503);
        }
        $result = ['id' => $public,'reserved_seconds' => $seconds,'token' => $token['token'],'token_expires_at' => $token['expires_at']];
        return $this->saveIdempotent($userId, $key, $endpoint, $result, 201);
    }

    public function renew(string $userId, string $public, ?string $key, int $seconds): array
    {

        $this->enabled();
        $this->requireIdempotencyKey($key);
        $seconds = $this->seconds($seconds);
        $endpoint = '/calls/{id}/renew';
        if ($key !== null && ($old = $this->idempotent($userId, $key, $endpoint)) !== null) {
            return $old;
        }
        $this->pdo->beginTransaction();
        try {
            $uid = $this->lockUser($userId);
            if ($key !== null && ($old = $this->idempotent($userId, $key, $endpoint)) !== null) {
                $this->pdo->commit();
                return $old;
            }
            $call = $this->lockCall($uid, $public);
            if (!$call || $call['status'] !== 'active') {
                throw new Http('CALL_NOT_ACTIVE', 'Call is not active', 409);
            }
            $this->ensureAllowance($uid, $this->clock->now());
            if ($this->ledgerBalance($uid, $this->clock->now()) < $seconds) {
                throw new Http('QUOTA_EXCEEDED', 'Monthly call quota exceeded', 429);
            }
            $this->lockGlobal($this->clock->now()->format('Y-m-d'), $seconds);
            $q = $this->pdo->prepare('UPDATE call_sessions SET reserved_seconds=reserved_seconds+:s WHERE id=:id');
            $q->execute(['s' => $seconds,'id' => $call['id']]);
            $this->entry($uid, (int)$call['id'], 'reserve', -$seconds);
            $this->pdo->commit();
        } catch (\Throwable $e) {
            if ($this->pdo->inTransaction()) {
                $this->pdo->rollBack();
            }
            throw $e;
        }
        $token = $this->tokens->mint();
        $result = ['id' => $public,'reserved_seconds' => $seconds,'token' => $token['token'],'token_expires_at' => $token['expires_at']];
        return $this->saveIdempotent($userId, $key, $endpoint, $result, 200);
    }

    public function end(string $userId, string $public, ?string $key): array
    {
        $this->enabled();
        $this->requireIdempotencyKey($key);
        $endpoint = '/calls/{id}/end';
        if ($key !== null && ($old = $this->idempotent($userId, $key, $endpoint)) !== null) {
            return $old;
        }
        $result = $this->settleByPublic($userId, $public, false);
        return $this->saveIdempotent($userId, $key, $endpoint, $result, 200);
    }

    public function usage(string $userId): array
    {
        $uid = $this->lockUserRead($userId);
        $now = $this->clock->now();
        $start = $this->periodStart($now);
        $q = $this->pdo->prepare("SELECT COALESCE(SUM(CASE WHEN entry_type='allowance' THEN seconds ELSE 0 END),0) allowance, COALESCE(SUM(seconds),0) balance FROM usage_ledger WHERE user_id=:uid AND created_at>=:start");
        $q->execute(['uid' => $uid, 'start' => $start]);
        $row = $q->fetch() ?: ['allowance' => 0, 'balance' => 0];
        if ((int)$row['allowance'] === 0) {
            // No allowance entry yet in this period (it is created on the first call): show the full allowance.
            $full = (int)$this->config->get('limits.free_seconds_per_period', 108000);
            $row = ['allowance' => $full, 'balance' => $full + (int)$row['balance']];
        }
        return ['allowance_seconds' => (int)$row['allowance'], 'remaining_seconds' => max(0, (int)$row['balance']), 'reset_date' => $this->nextReset($now)];
    }

    public function settleOrphans(int $ageSeconds = 120): int
    {
        $q = $this->pdo->prepare("SELECT cs.public_id,u.public_id AS user_public FROM call_sessions cs JOIN users u ON u.id=cs.user_id WHERE cs.status='active' AND DATE_ADD(cs.started_at, INTERVAL (cs.reserved_seconds + :age) SECOND) < UTC_TIMESTAMP()");
        $q->bindValue('age', $ageSeconds, PDO::PARAM_INT);
        $q->execute();
        $count = 0;
        foreach ($q as $row) {
            try {
                $this->settleByPublic((string)$row['user_public'], (string)$row['public_id'], true);
                $count++;
            } catch (\Throwable) {
            }
        }

            return $count;
    }

    private function settleByPublic(string $userId, string $public, bool $orphan): array
    {

        $this->pdo->beginTransaction();
        try {
            $uid = $this->lockUser($userId);
                $call = $this->lockCall($uid, $public);
            if (!$call) {
                throw new Http('NOT_FOUND', 'Resource not found', 404);
            }
            if ($call['status'] !== 'active') {
                $this->pdo->commit();
                return ['id' => $public,'status' => $call['status'],'used_seconds' => (int)$call['used_seconds']];
            }
            $started = new \DateTimeImmutable((string)$call['started_at'], new \DateTimeZone('UTC'));
            $used = min((int)$call['reserved_seconds'], max(0, $this->clock->now()->getTimestamp() - $started->getTimestamp()));
            $refund = (int)$call['reserved_seconds'] - $used;
            if ($refund > 0) {
                $this->entry($uid, (int)$call['id'], 'refund', $refund);
                $this->decrementGlobal($started->format('Y-m-d'), $refund);
            }
            $q = $this->pdo->prepare("UPDATE call_sessions SET status='settled',used_seconds=:used,ended_at=:ended WHERE id=:id");
            $q->execute(['used' => $used,'ended' => $this->clock->now()->format('Y-m-d H:i:s'),'id' => $call['id']]);
            $this->pdo->commit();
            return ['id' => $public,'status' => 'settled','used_seconds' => $used,'reserved_seconds' => (int)$call['reserved_seconds']];
        } catch (\Throwable $e) {
            if ($this->pdo->inTransaction()) {
                $this->pdo->rollBack();
            }throw $e;
        }
    }
    private function enabled(): void
    {
        if (!$this->config->get('app.calls_enabled', false)) {
            throw new Http('CALLS_DISABLED', 'Voice calls are temporarily unavailable', 503);
        }
    }
    private function seconds(int $seconds): int
    {
        if ($seconds < 1) {
            $seconds = (int)$this->config->get('limits.max_call_seconds_per_segment', 540);
        }

            return min($seconds, (int)$this->config->get('limits.max_call_seconds_per_segment', 540));
    }
    private function lockUser(string $public): int
    {
        $q = $this->pdo->prepare('SELECT id FROM users WHERE public_id=:id FOR UPDATE');
        $q->execute(['id' => $public]);
        $id = $q->fetchColumn();
        if (!$id) {
            throw new Http('NOT_FOUND', 'Resource not found', 404);
        }return(int)$id;
    }

    private function lockUserRead(string $public): int
    {
        $q = $this->pdo->prepare('SELECT id FROM users WHERE public_id=:id');
        $q->execute(['id' => $public]);
        $id = $q->fetchColumn();
        if (!$id) {
            throw new Http('NOT_FOUND', 'Resource not found', 404);
        }
        return (int)$id;
    }
    private function lockCall(int $uid, string $public): ?array
    {
        $q = $this->pdo->prepare('SELECT * FROM call_sessions WHERE user_id=:uid AND public_id=:id FOR UPDATE');
        $q->execute(['uid' => $uid,'id' => $public]);
        $x = $q->fetch();
        return is_array($x) ? $x : null;
    }
    /** Allowance periods are the 1st-15th and the 16th-end of each month (reset roughly every 15 days). */
    private function periodStart(\DateTimeImmutable $now): string
    {
        $day = (int)$now->format('j') >= 16 ? 16 : 1;
        return $now->setDate((int)$now->format('Y'), (int)$now->format('n'), $day)->format('Y-m-d 00:00:00');
    }
    private function nextReset(\DateTimeImmutable $now): string
    {
        if ((int)$now->format('j') < 16) {
            return $now->setDate((int)$now->format('Y'), (int)$now->format('n'), 16)->format('Y-m-d');
        }
        return $now->modify('first day of next month')->format('Y-m-d');
    }
    private function ensureAllowance(int $uid, \DateTimeImmutable $now): void
    {
        $q = $this->pdo->prepare("SELECT COUNT(*) FROM usage_ledger WHERE user_id=:uid AND entry_type='allowance' AND created_at>=:start");
        $q->execute(['uid' => $uid,'start' => $this->periodStart($now)]);
        if (!(int)$q->fetchColumn()) {
            $this->entry($uid, null, 'allowance', (int)$this->config->get('limits.free_seconds_per_period', 108000));
        }
    }
    private function ledgerBalance(int $uid, \DateTimeImmutable $now): int
    {
        $q = $this->pdo->prepare("SELECT COALESCE(SUM(seconds),0) FROM usage_ledger WHERE user_id=:uid AND created_at>=:start");
        $q->execute(['uid' => $uid,'start' => $this->periodStart($now)]);
        return(int)$q->fetchColumn();
    }
    private function entry(int $uid, ?int $call, string $type, int $seconds): void
    {
        $q = $this->pdo->prepare('INSERT INTO usage_ledger(user_id,call_session_id,entry_type,seconds) VALUES(:uid,:call,:type,:seconds)');
        $q->execute(['uid' => $uid,'call' => $call,'type' => $type,'seconds' => $seconds]);
    }
    private function lockGlobal(string $date, int $seconds): void
    {
        $q = $this->pdo->prepare('INSERT INTO global_usage_daily(usage_date,seconds) VALUES(:date,0) ON DUPLICATE KEY UPDATE usage_date=VALUES(usage_date)');
        $q->execute(['date' => $date]);
        $q = $this->pdo->prepare('SELECT seconds FROM global_usage_daily WHERE usage_date=:date FOR UPDATE');
        $q->execute(['date' => $date]);
        if ((int)$q->fetchColumn() + $seconds > (int)$this->config->get('limits.global_daily_budget_seconds', 36000)) {
            throw new Http('GLOBAL_BUDGET_EXCEEDED', 'Daily call budget exceeded', 429);
        }
        $q = $this->pdo->prepare('UPDATE global_usage_daily SET seconds=seconds+:seconds WHERE usage_date=:date');
        $q->execute(['date' => $date, 'seconds' => $seconds]);
    }
    private function decrementGlobal(string $date, int $seconds): void
    {
        $q = $this->pdo->prepare('UPDATE global_usage_daily SET seconds=GREATEST(0,seconds-:s) WHERE usage_date=:date');
        $q->execute(['date' => $date,'s' => $seconds]);
    }

    private function requireIdempotencyKey(?string $key): void
    {
        if ($key === null || trim($key) === '' || strlen($key) > 255) {
            throw new Http('IDEMPOTENCY_KEY_REQUIRED', 'Idempotency-Key header is required', 400);
        }
    }
    private function idempotent(string $uid, ?string $key, string $endpoint): ?array
    {
        if ($key === null || $key === '') {
            return null;
        }$q = $this->pdo->prepare('SELECT response_body FROM idempotency_keys WHERE user_id=(SELECT id FROM users WHERE public_id=:uid) AND `key`=:key AND endpoint=:endpoint');
        $q->execute(['uid' => $uid,'key' => $key,'endpoint' => $endpoint]);
        $row = $q->fetch();
        if (!$row) {
            return null;
        }return json_decode((string)$row['response_body'], true) ?: null;
    }

    private function claimIdempotency(string $uid, string $key, string $endpoint): bool
    {
        $q = $this->pdo->prepare(
            'INSERT IGNORE INTO idempotency_keys(user_id,`key`,endpoint) VALUES((SELECT id FROM users WHERE public_id=:uid),:key,:endpoint)'
        );
        $q->execute(['uid' => $uid, 'key' => $key, 'endpoint' => $endpoint]);
        return $q->rowCount() === 1;
    }
    private function saveIdempotent(string $uid, ?string $key, string $endpoint, array $result, int $status): array
    {
        if ($key === null || $key === '') {
            return$result;
        }$body = json_encode($result, JSON_THROW_ON_ERROR);
        $q = $this->pdo->prepare('INSERT INTO idempotency_keys(user_id,`key`,endpoint,response_hash,response_body,response_status) VALUES((SELECT id FROM users WHERE public_id=:uid),:key,:endpoint,:hash,:body,:status) ON DUPLICATE KEY UPDATE response_hash=VALUES(response_hash),response_body=VALUES(response_body),response_status=VALUES(response_status)');
        $q->execute(['uid' => $uid,'key' => $key,'endpoint' => $endpoint,'hash' => hash('sha256', $body),'body' => $body,'status' => $status]);
        return$result;
    }
}
