<?php

declare(strict_types=1);

namespace Tolkora\Services;

use PDO;
use Tolkora\Exceptions\Http;

final class AccountDeletion
{
    public function __construct(private PDO $pdo)
    {
    }

    public function delete(string $userPublicId): void
    {
        $lookup = $this->pdo->prepare('SELECT id FROM users WHERE public_id=?');
        $lookup->execute([$userPublicId]);
        $userId = $lookup->fetchColumn();
        if ($userId === false) {
            throw new Http('NOT_FOUND', 'Resource not found', 404);
        }

        $this->pdo->beginTransaction();
        try {
            $audit = $this->pdo->prepare('INSERT INTO audit_log(user_id,event) VALUES(?,?)');
            $audit->execute([$userId, 'account_deleted']);
            foreach (
                [
                'DELETE FROM idempotency_keys WHERE user_id=?',
                'DELETE FROM usage_ledger WHERE user_id=?',
                'DELETE FROM call_sessions WHERE user_id=?',
                'DELETE FROM mail_queue WHERE user_id=?',
                'DELETE FROM conversations WHERE user_id=?',
                ] as $sql
            ) {
                $delete = $this->pdo->prepare($sql);
                $delete->execute([$userId]);
            }
            $delete = $this->pdo->prepare('DELETE FROM users WHERE id=?');
            $delete->execute([$userId]);
            $this->pdo->commit();
        } catch (\Throwable $exception) {
            if ($this->pdo->inTransaction()) {
                $this->pdo->rollBack();
            }
            throw $exception;
        }
    }
}
