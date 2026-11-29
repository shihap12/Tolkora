<?php

declare(strict_types=1);

namespace Tolkora\Core;

final class SessionHandlerDb implements \SessionHandlerInterface
{
    /** @var array<string,string> payload read at the start of the request, to skip no-op writes */
    private array $seen = [];

    public function __construct(private \PDO $pdo, private int $ttl = 604800, private int $idle = 0)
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
        $s = $this->pdo->prepare('SELECT data,last_activity FROM sessions WHERE id=? AND expires_at>?');
        $s->execute([$id, time()]);
        $row = $s->fetch();
        if ($row === false) {
            return '';
        }
        // Idle timeout: a session unused for longer than $idle seconds is dead.
        if ($this->idle > 0 && (int) $row['last_activity'] < time() - $this->idle) {
            $this->destroy($id);
            return '';
        }
        $v = $row['data'];
        // Refresh last_activity at most once a minute (idle timeouts are hours long), so busy sessions do not
        // cost an extra UPDATE on every request.
        if (time() - (int) $row['last_activity'] >= 60) {
            $touch = $this->pdo->prepare('UPDATE sessions SET last_activity=? WHERE id=?');
            $touch->execute([time(), $id]);
        }
        $this->seen[$id] = (string) $v;
        return (string) $v;
    }

    public function write(string $id, string $data): bool
    {
        if (isset($this->seen[$id]) && $this->seen[$id] === $data) {
            return true; // nothing changed during this request: skip the database write
        }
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
