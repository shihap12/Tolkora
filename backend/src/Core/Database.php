<?php

declare(strict_types=1);

namespace Tolkora\Core;

use PDO;

final class Database
{
    private PDO $pdo;
    public function __construct(Config $config)
    {
        $d = $config->get('database', []);
        $dsn = sprintf('mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4', $d['host'], $d['port'], $d['name']);
        // Web requests reuse a persistent connection per worker instead of opening (and later closing) a TCP
        // connection to MariaDB on every request. That is what keeps thousands of requests cheap. CLI jobs
        // (cron) never use it. Set DB_PERSISTENT=0 to turn it off.
        $persistent = PHP_SAPI !== 'cli' && (\Tolkora\Core\Env::get('DB_PERSISTENT') ?: '1') !== '0';
        try {
            $this->pdo = new PDO($dsn, $d['user'], $d['pass'], [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_EMULATE_PREPARES => false,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_PERSISTENT => $persistent,
                PDO::ATTR_TIMEOUT => 3,
            ]);
        } catch (\PDOException $e) {
            error_log('DB connect failed: ' . $e->getMessage());
            // Too many connections / database down: answer with a clean 503 instead of a PHP fatal error.
            throw new \Tolkora\Exceptions\Http('SERVICE_BUSY', 'Service is busy, please retry in a moment', 503);
        }
        if ($persistent) {
            // A persistent connection must never carry an open transaction into the next request.
            $pdo = $this->pdo;
            register_shutdown_function(static function () use ($pdo): void {
                try {
                    if ($pdo->inTransaction()) {
                        $pdo->rollBack();
                    }
                } catch (\Throwable) {
                }
            });
        }
    }

    public function pdo(): PDO
    {
        return $this->pdo;
    }

    public function ping(): bool
    {
        $this->pdo->query('SELECT 1');
        return true;
    }
}
