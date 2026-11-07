<?php

declare(strict_types=1);

require dirname(__DIR__) . '/bootstrap/app.php';

use Tolkora\Services\CronLock;
use Tolkora\Services\WelcomeEmailWorker;

$result = $container->get(CronLock::class)->run(
    'tolkora:send-welcome-emails',
    static fn (): int => $container->get(WelcomeEmailWorker::class)->process()
);

fwrite(STDOUT, sprintf("sent %d welcome emails\n", (int) ($result ?? 0)));
