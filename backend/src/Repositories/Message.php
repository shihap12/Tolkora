<?php

declare(strict_types=1);

namespace Tolkora\Repositories;

use PDO;
use Tolkora\Core\Ulid;

final class Message
{
    public function __construct(private PDO $pdo)
    {
    }

    public function list(int $conversation): array
    {
        $s = $this->pdo->prepare('SELECT public_id,role,source,content,created_at FROM messages WHERE conversation_id=? ORDER BY id ASC LIMIT 100');
        $s->execute([$conversation]);
        return $s->fetchAll();
    }

    public function create(int $conversation, string $role, string $source, string $content): array
    {
        $id = Ulid::generate();
        $s = $this->pdo->prepare('INSERT INTO messages(public_id,conversation_id,role,source,content) VALUES(?,?,?,?,?)');
        $s->execute([$id,$conversation,$role,$source,$content]);
        $q = $this->pdo->prepare('SELECT public_id,role,source,content,created_at FROM messages WHERE public_id=?');
        $q->execute([$id]);
        return $q->fetch();
    }

    public function internalId(int $conversation, string $id): ?int
    {
        $s = $this->pdo->prepare('SELECT id FROM messages WHERE conversation_id=? AND public_id=?');
        $s->execute([$conversation,$id]);
        $v = $s->fetchColumn();
        return $v === false ? null : (int)$v;
    }

    public function delete(int $conversation, string $id): bool
    {
        $s = $this->pdo->prepare('DELETE FROM messages WHERE conversation_id=? AND public_id=?');
        $s->execute([$conversation,$id]);
        return $s->rowCount() > 0;
    }
}
