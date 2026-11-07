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
        $this->pdo = new PDO($dsn, $d['user'], $d['pass'], [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,PDO::ATTR_EMULATE_PREPARES => false,PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC]);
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
