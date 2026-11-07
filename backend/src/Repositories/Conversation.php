<?php

declare(strict_types=1);

namespace Tolkora\Repositories;

use PDO;
use Tolkora\Core\Ulid;

final class Conversation
{
    public function __construct(private PDO $pdo)
    {
    }

    private function uid(string $public): ?int
    {
        $s = $this->pdo->prepare('SELECT id FROM users WHERE public_id=?');
        $s->execute([$public]);
        $v = $s->fetchColumn();
        return $v === false ? null : (int)$v;
    }

    public function find(string $user, string $id): ?array
    {
        $uid = $this->uid($user);
        if (!$uid) {
            return null;
        }$s = $this->pdo->prepare('SELECT public_id,title,mode,created_at,updated_at FROM conversations WHERE public_id=? AND user_id=?');
        $s->execute([$id,$uid]);
        return $s->fetch() ?: null;
    }

    public function list(string $user): array
    {
        $uid = $this->uid($user);
        if (!$uid) {
            return [];
        }$s = $this->pdo->prepare('SELECT public_id,title,mode,created_at,updated_at FROM conversations WHERE user_id=? ORDER BY updated_at DESC LIMIT 100');
        $s->execute([$uid]);
        return $s->fetchAll();
    }

    public function create(string $user, string $title, string $mode): array
    {
        $uid = $this->uid($user);
        if (!$uid) {
            throw new \RuntimeException('User not found');
        }$id = Ulid::generate();
        $s = $this->pdo->prepare('INSERT INTO conversations(public_id,user_id,title,mode) VALUES(?,?,?,?)');
        $s->execute([$id,$uid,$title,$mode]);
        return $this->find($user, $id) ?? [];
    }

    public function update(string $user, string $id, ?string $title, ?string $mode): ?array
    {
        $uid = $this->uid($user);
        if (!$uid) {
            return null;
        }$s = $this->pdo->prepare('UPDATE conversations SET title=COALESCE(?,title),mode=COALESCE(?,mode) WHERE public_id=? AND user_id=?');
        $s->execute([$title,$mode,$id,$uid]);
        return $this->find($user, $id);
    }

    public function delete(string $user, string $id): bool
    {
        $uid = $this->uid($user);
        $s = $this->pdo->prepare('DELETE FROM conversations WHERE public_id=? AND user_id=?');
        $s->execute([$id,$uid]);
        return $s->rowCount() > 0;
    }

    public function internalId(string $user, string $id): ?int
    {
        $uid = $this->uid($user);
        $s = $this->pdo->prepare('SELECT id FROM conversations WHERE public_id=? AND user_id=?');
        $s->execute([$id,$uid]);
        $v = $s->fetchColumn();
        return $v === false ? null : (int)$v;
    }
}
