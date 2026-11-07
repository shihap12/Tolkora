<?php

declare(strict_types=1);

namespace Tolkora\Repositories;

use PDO;

final class Correction
{
    public function __construct(private PDO $pdo)
    {
    }

    public function list(int $conversation): array
    {
        $s = $this->pdo->prepare('SELECT c.id,c.original,c.corrected,c.explanation,c.created_at FROM corrections c JOIN messages m ON m.id=c.message_id WHERE m.conversation_id=? ORDER BY c.id ASC');
        $s->execute([$conversation]);
        return $s->fetchAll();
    }

    public function create(int $message, string $original, string $corrected, string $explanation): array
    {
        $s = $this->pdo->prepare('INSERT INTO corrections(message_id,original,corrected,explanation) VALUES(?,?,?,?)');
        $s->execute([$message,$original,$corrected,$explanation]);
        return ['id' => (int)$this->pdo->lastInsertId(),'original' => $original,'corrected' => $corrected,'explanation' => $explanation];
    }
}
