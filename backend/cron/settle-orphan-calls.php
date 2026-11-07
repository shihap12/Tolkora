<?php

declare(strict_types=1);

require dirname(__DIR__) . '/bootstrap/app.php';

$result = $container->get(\Tolkora\Services\CronLock::class)->run(
    'tolkora:settle-orphan-calls',
    static fn (): int => $container->get(\Tolkora\Services\CallLifecycle::class)->settleOrphans()
);

fwrite(STDOUT, 'settled ' . (int) ($result ?? 0) . " orphan calls\n");
