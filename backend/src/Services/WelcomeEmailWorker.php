<?php

declare(strict_types=1);

namespace Tolkora\Services;

use PDO;
use Tolkora\Core\Clock;
use Tolkora\Core\Config;

final class WelcomeEmailWorker
{
    public function __construct(
        private PDO $pdo,
        private MailService $mail,
        private Config $config,
        private Clock $clock
    ) {
    }

    public function process(): int
    {
        $cap = max(0, (int) $this->config->get('limits.mail_daily_cap', 90));
        if ($cap === 0) {
            return 0;
        }

        $sent = $this->sentToday();
        $processed = 0;
        while ($sent < $cap) {
            $message = $this->claimNext();
            if ($message === null) {
                break;
            }

            try {
                $this->mail->send(
                    (string) $message['email'],
                    'Welcome to Tolkora',
                    sprintf(
                        "Hi %s,\n\nWelcome to Tolkora. We hope you enjoy practising English.\n",
                        (string) $message['name']
                    )
                );
                $this->markSent((int) $message['id']);
                $sent++;
                $processed++;
            } catch (\Throwable) {
                // The attempt is already durable; a later run will retry it.
                break;
            }

            $delay = max(0, (int) $this->config->get('limits.mail_throttle_microseconds', 100000));
            if ($delay > 0) {
                usleep($delay);
            }
        }

        return $processed;
    }

    private function sentToday(): int
    {
        $statement = $this->pdo->query(
            "SELECT COUNT(*) FROM mail_queue
             WHERE status='sent' AND sent_at >= UTC_DATE()"
        );
        return (int) $statement->fetchColumn();
    }

    /** @return array{id: int, email: string, name: string}|null */
    private function claimNext(): ?array
    {
        $this->pdo->beginTransaction();
        try {
            $statement = $this->pdo->query(
                "SELECT mq.id, u.email, u.name
                 FROM mail_queue mq
                 INNER JOIN users u ON u.id = mq.user_id
                 WHERE mq.status='queued' AND mq.kind='welcome'
                 ORDER BY mq.created_at ASC, mq.id ASC
                 LIMIT 1 FOR UPDATE"
            );
            $row = $statement->fetch();
            if (!is_array($row)) {
                $this->pdo->commit();
                return null;
            }

            $update = $this->pdo->prepare(
                'UPDATE mail_queue SET attempts=attempts+1 WHERE id=:id AND status=\'queued\''
            );
            $update->execute(['id' => $row['id']]);
            $this->pdo->commit();
            return [
                'id' => (int) $row['id'],
                'email' => (string) $row['email'],
                'name' => (string) $row['name'],
            ];
        } catch (\Throwable $exception) {
            if ($this->pdo->inTransaction()) {
                $this->pdo->rollBack();
            }
            throw $exception;
        }
    }

    private function markSent(int $id): void
    {
        $statement = $this->pdo->prepare(
            "UPDATE mail_queue SET status='sent', sent_at=:sent_at
             WHERE id=:id AND status='queued'"
        );
        $statement->execute([
            'id' => $id,
            'sent_at' => $this->clock->now()->format('Y-m-d H:i:s'),
        ]);
    }
}
