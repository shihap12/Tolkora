<?php

declare(strict_types=1);

namespace Tolkora\Core;

final class SessionHandlerDb implements \SessionHandlerInterface
{
    public function __construct(private \PDO $pdo, private int $ttl = 604800)
    {
    }

    public function open(string $path, string $name): bool
    {
        return true;
    }

    public function close(): bool
    {
        return true;
    }

    public function read(string $id): string
    {
        $s = $this->pdo->prepare('SELECT data FROM sessions WHERE id=? AND expires_at>?');
        $s->execute([$id, time()]);
        $v = $s->fetchColumn();
        if ($v === false) {
            return '';
        }
        $touch = $this->pdo->prepare('UPDATE sessions SET last_activity=? WHERE id=?');
        $touch->execute([time(), $id]);
        return (string) $v;
    }

    public function write(string $id, string $data): bool
    {
        $s = $this->pdo->prepare(
            'INSERT INTO sessions(id,data,last_activity,expires_at) VALUES(?,?,?,?)
             ON DUPLICATE KEY UPDATE data=VALUES(data),last_activity=VALUES(last_activity)'
        );
        return $s->execute([$id,$data,time(),time() + $this->ttl]);
    }

    public function destroy(string $id): bool
    {
        $s = $this->pdo->prepare('DELETE FROM sessions WHERE id=?');
        return $s->execute([$id]);
    }

    public function gc(int $max_lifetime): int
    {
        $s = $this->pdo->prepare('DELETE FROM sessions WHERE expires_at<?');
        $s->execute([time()]);
        return $s->rowCount();
    }
}
