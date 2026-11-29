<?php

declare(strict_types=1);

require dirname(__DIR__) . '/bootstrap/app.php';

use Tolkora\Services\CronLock;

$result = $container->get(CronLock::class)->run(
    'tolkora:reset-monthly-usage',
    static function () use ($container): int {
        $pdo = $container->get(PDO::class);
        $config = $container->get(\Tolkora\Core\Config::class);
        $seconds = (int) $config->get('limits.free_seconds_per_period', 108000);
        $now = new DateTimeImmutable('now', new DateTimeZone('UTC'));
        $day = (int) $now->format('j') >= 16 ? 16 : 1;
        $start = $now->setDate((int) $now->format('Y'), (int) $now->format('n'), $day)->format('Y-m-d 00:00:00');
        $users = $pdo->query('SELECT id FROM users');
        $insert = $pdo->prepare(
            "INSERT INTO usage_ledger(user_id, entry_type, seconds)
             SELECT :user_id, 'allowance', :seconds FROM DUAL
             WHERE NOT EXISTS (
                 SELECT 1 FROM usage_ledger
                 WHERE user_id=:check_user_id AND entry_type='allowance' AND created_at>=:start
             )"
        );
        $count = 0;
        $pdo->beginTransaction();
        try {
            foreach ($users as $user) {
                $insert->execute([
                    'user_id' => $user['id'],
                    'seconds' => $seconds,
                    'check_user_id' => $user['id'],
                    'start' => $start,
                ]);
                $count += $insert->rowCount();
            }
            $pdo->commit();
        } catch (Throwable $exception) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $exception;
        }
        return $count;
    }
);

fwrite(STDOUT, sprintf("added %d monthly allowances\n", (int) ($result ?? 0)));
