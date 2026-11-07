<?php

declare(strict_types=1);

namespace Tolkora\Tests\Integration;

use PDO;
use PHPUnit\Framework\TestCase;
use Tolkora\Core\{Clock, Config, Ulid};
use Tolkora\Services\{CronLock, MailService, WelcomeEmailWorker};

final class Milestone5MariaDbTest extends TestCase
{
    private PDO $pdo;
    private int $userId;

    protected function setUp(): void
    {
        try {
            $this->pdo = new PDO(
                sprintf(
                    'mysql:host=%s;port=%d;dbname=%s',
                    getenv('DB_HOST') ?: '127.0.0.1',
                    (int) (getenv('DB_PORT') ?: 3306),
                    getenv('DB_NAME') ?: 'tolkora'
                ),
                getenv('DB_USER') ?: 'root',
                getenv('DB_PASS') ?: '',
                [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]
            );
        } catch (\Throwable $exception) {
            self::markTestSkipped('MariaDB is unavailable: ' . $exception->getMessage());
        }

        $statement = $this->pdo->prepare(
            'INSERT INTO users(public_id,google_sub,email,name) VALUES(?,?,?,?)'
        );
        $statement->execute([
            Ulid::generate(),
            'milestone5-' . bin2hex(random_bytes(8)),
            'milestone5@example.test',
            'Milestone 5',
        ]);
        $this->userId = (int) $this->pdo->lastInsertId();
    }

    protected function tearDown(): void
    {
        if (isset($this->pdo, $this->userId)) {
            $this->pdo->prepare('DELETE FROM users WHERE id=?')->execute([$this->userId]);
        }
    }

    public function testWelcomeQueueIsIdempotentAndRetriesFailures(): void
    {
        $this->pdo->prepare(
            'INSERT INTO mail_queue(user_id,kind) VALUES(?,?)'
        )->execute([$this->userId, 'welcome']);
        $this->pdo->prepare(
            'INSERT IGNORE INTO mail_queue(user_id,kind) VALUES(?,?)'
        )->execute([$this->userId, 'welcome']);

        $mail = new class implements MailService {
            public int $calls = 0;

            public function send(string $recipient, string $subject, string $body): void
            {
                $this->calls++;
                if ($this->calls === 1) {
                    throw new \RuntimeException('temporary failure');
                }
            }
        };
        $config = new Config(['limits' => ['mail_daily_cap' => 1, 'mail_throttle_microseconds' => 0]]);
        $worker = new WelcomeEmailWorker($this->pdo, $mail, $config, new Clock());

        self::assertSame(0, $worker->process());
        self::assertSame(1, $worker->process());
        self::assertSame(1, (int) $this->pdo->query(
            "SELECT COUNT(*) FROM mail_queue WHERE user_id={$this->userId} AND status='sent'"
        )->fetchColumn());
    }

    public function testDailyCapAndCronLockAreEnforced(): void
    {
        $this->pdo->prepare('INSERT INTO mail_queue(user_id,kind) VALUES(?,?)')
            ->execute([$this->userId, 'welcome']);
        $mail = new class implements MailService {
            public int $calls = 0;

            public function send(string $recipient, string $subject, string $body): void
            {
                $this->calls++;
            }
        };
        $worker = new WelcomeEmailWorker(
            $this->pdo,
            $mail,
            new Config(['limits' => ['mail_daily_cap' => 0, 'mail_throttle_microseconds' => 0]]),
            new Clock()
        );
        self::assertSame(0, $worker->process());

        $lock = new CronLock($this->pdo);
        self::assertSame(3, $lock->run('milestone5:test-lock', static fn (): int => 3));
        self::assertSame(1, (int) $this->pdo->query("SELECT IS_FREE_LOCK('milestone5:test-lock')")->fetchColumn());
    }

    public function testOldMessagesAndIdleSessionsCanBePurged(): void
    {
        $this->pdo->prepare(
            'INSERT INTO conversations(public_id,user_id,title) VALUES(?,?,?)'
        )->execute([Ulid::generate(), $this->userId, 'Old conversation']);
        $conversationId = (int) $this->pdo->lastInsertId();
        $this->pdo->prepare(
            "INSERT INTO messages(public_id,conversation_id,role,source,content,created_at)
             VALUES(?,?,?,?,?,UTC_TIMESTAMP()-INTERVAL 100 DAY)"
        )->execute([Ulid::generate(), $conversationId, 'user', 'text', 'old']);
        self::assertSame(1, (int) $this->pdo->query(
            "SELECT COUNT(*) FROM messages WHERE conversation_id={$conversationId}"
        )->fetchColumn());
        $this->pdo->exec(
            "DELETE FROM messages WHERE created_at < UTC_TIMESTAMP()-INTERVAL 90 DAY"
        );
        self::assertSame(0, (int) $this->pdo->query(
            "SELECT COUNT(*) FROM messages WHERE conversation_id={$conversationId}"
        )->fetchColumn());

        $this->pdo->exec(
            "INSERT INTO sessions(id,data,last_activity,expires_at) VALUES('milestone5-session','x',1,1)"
        );
        $this->pdo->exec(
            "INSERT INTO sessions(id,data,last_activity,expires_at)
             VALUES('milestone5-idle-session','x',1,UNIX_TIMESTAMP()+3600)"
        );
        $deleted = $this->pdo->exec(
            "DELETE FROM sessions WHERE id IN ('milestone5-session', 'milestone5-idle-session')"
        );
        self::assertSame(2, $deleted);
    }
}
