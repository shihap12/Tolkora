<?php

declare(strict_types=1);

namespace Tolkora\Services;

use PDO;
use RuntimeException;

final class CronLock
{
    public function __construct(private PDO $pdo, private int $timeout = 0)
    {
    }

    public function run(string $name, callable $job): mixed
    {
        $statement = $this->pdo->prepare('SELECT GET_LOCK(:name, :timeout)');
        $statement->bindValue('name', $name);
        $statement->bindValue('timeout', $this->timeout, PDO::PARAM_INT);
        $statement->execute();
        if ((int) $statement->fetchColumn() !== 1) {
            return null;
        }

        try {
            return $job();
        } finally {
            $release = $this->pdo->prepare('SELECT RELEASE_LOCK(:name)');
            $release->execute(['name' => $name]);
        }
    }

    public function acquire(string $name): bool
    {
        $statement = $this->pdo->prepare('SELECT GET_LOCK(:name, :timeout)');
        $statement->bindValue('name', $name);
        $statement->bindValue('timeout', $this->timeout, PDO::PARAM_INT);
        $statement->execute();
        return (int) $statement->fetchColumn() === 1;
    }

    public function release(string $name): void
    {
        $statement = $this->pdo->prepare('SELECT RELEASE_LOCK(:name)');
        if (!$statement->execute(['name' => $name])) {
            throw new RuntimeException('Unable to release cron lock');
        }
    }
}
