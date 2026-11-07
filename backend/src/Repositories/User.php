<?php

declare(strict_types=1);

namespace Tolkora\Repositories;

use PDO;
use Tolkora\Core\Ulid;

final class User implements UserRepository
{
    public function __construct(private PDO $pdo)
    {
    }

    /** @param array{sub: string, email: string, name: string, picture: ?string} $identity */
    public function createOrGet(array $identity): array
    {
        $this->pdo->beginTransaction();
        try {
            $statement = $this->pdo->prepare(
                'INSERT INTO users (public_id, google_sub, email, name, picture_url, last_login_at)
                 VALUES (:public_id, :google_sub, :email, :name, :picture_url, CURRENT_TIMESTAMP)
                 ON DUPLICATE KEY UPDATE email = VALUES(email), name = VALUES(name),
                 picture_url = VALUES(picture_url), last_login_at = CURRENT_TIMESTAMP'
            );
            $statement->execute([
                'public_id' => Ulid::generate(),
                'google_sub' => $identity['sub'],
                'email' => $identity['email'],
                'name' => $identity['name'],
                'picture_url' => $identity['picture'],
            ]);
            $created = $statement->rowCount() === 1;
            $select = $this->pdo->prepare('SELECT id, public_id, email, name, picture_url FROM users WHERE google_sub = :google_sub');
            $select->execute(['google_sub' => $identity['sub']]);
            $user = $select->fetch();
            if (!is_array($user)) {
                throw new \RuntimeException('User was not created');
            }
            if ($created) {
                try {
                    $mail = $this->pdo->prepare(
                        "INSERT INTO mail_queue (user_id, kind)
                         SELECT :user_id, :kind FROM DUAL
                         WHERE NOT EXISTS (
                             SELECT 1 FROM mail_queue WHERE user_id=:user_id_check AND kind=:kind_check
                         )"
                    );
                    $mail->execute([
                        'user_id' => $user['id'],
                        'kind' => 'welcome',
                        'user_id_check' => $user['id'],
                        'kind_check' => 'welcome',
                    ]);
                } catch (\PDOException $exception) {
                    if (!str_contains(strtolower($exception->getMessage()), 'mail_queue')) {
                        throw $exception;
                    }
                }
            }
            $this->pdo->commit();
            return $user;
        } catch (\Throwable $exception) {
            if ($this->pdo->inTransaction()) {
                $this->pdo->rollBack();
            }
            throw $exception;
        }
    }
}
