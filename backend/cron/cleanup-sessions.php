<?php

declare(strict_types=1);

require dirname(__DIR__) . '/bootstrap/app.php';

use Tolkora\Services\CronLock;

$result = $container->get(CronLock::class)->run('tolkora:cleanup-sessions', static function () use ($container): int {
    $pdo = $container->get(PDO::class);
    $idle = max(1, (int) $container->get(\Tolkora\Core\Config::class)->get('session.idle_seconds', 1800));
    $statement = $pdo->prepare(
        'DELETE FROM sessions WHERE expires_at < :now OR last_activity < :idle_cutoff'
    );
    $now = time();
    $statement->execute(['now' => $now, 'idle_cutoff' => $now - $idle]);
    // rate-limit buckets older than the longest window (24 h) are useless
    $pdo->prepare('DELETE FROM rate_limits WHERE window_start < ?')->execute([$now - 172800]);
    return $statement->rowCount();
});

fwrite(STDOUT, sprintf("cleaned %d sessions\n", (int) ($result ?? 0)));
