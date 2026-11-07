<?php

declare(strict_types=1);

require dirname(__DIR__) . '/bootstrap/app.php';

use Tolkora\Services\CronLock;

$result = $container->get(CronLock::class)->run('tolkora:purge-old-messages', static function () use ($container): int {
    $pdo = $container->get(PDO::class);
    $config = $container->get(\Tolkora\Core\Config::class);
    $days = max(1, (int) $config->get('limits.message_retention_days', 90));
    $cutoff = (new DateTimeImmutable('now', new DateTimeZone('UTC')))
        ->modify(sprintf('-%d days', $days))->format('Y-m-d H:i:s');
    $statement = $pdo->prepare('DELETE FROM messages WHERE created_at < :cutoff');
    $statement->execute(['cutoff' => $cutoff]);
    return $statement->rowCount();
});

fwrite(STDOUT, sprintf("purged %d messages\n", (int) ($result ?? 0)));
