<?php

declare(strict_types=1);

namespace Tolkora\Tests\Integration;

use PDO;
use PDOException;
use PHPUnit\Framework\TestCase;
use Tolkora\Core\Ulid;
use Tolkora\Exceptions\Http;
use Tolkora\Repositories\{Conversation, Correction, Message};
use Tolkora\Services\{AccountDeletion, CallLifecycle};
use Tolkora\Core\{Clock, Config};
use Tolkora\Http\HttpClient;
use Tolkora\Services\GeminiTokenService;

final class SecurityMariaDbTest extends TestCase
{
    private PDO $pdo;
    private string $userA;
    private string $userB;

    protected function setUp(): void
    {
        try {
            $this->pdo = new PDO(
                getenv('TEST_DATABASE_DSN') ?: 'mysql:host=127.0.0.1;port=3306;dbname=tolkora;charset=utf8mb4',
                getenv('TEST_DATABASE_USER') ?: 'root',
                getenv('TEST_DATABASE_PASSWORD') ?: '',
                [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC]
            );
        } catch (PDOException $exception) {
            self::markTestSkipped('MariaDB is unavailable: ' . $exception->getMessage());
        }
        $this->userA = $this->createUser('security-a');
        $this->userB = $this->createUser('security-b');
    }

    protected function tearDown(): void
    {
        if (isset($this->pdo)) {
            $delete = $this->pdo->prepare('DELETE FROM users WHERE public_id IN (?,?)');
            $delete->execute([$this->userA, $this->userB]);
        }
    }

    public function testForeignConversationMessagesAndCorrectionsAreNotAccessible(): void
    {
        $conversation = new Conversation($this->pdo);
        $message = new Message($this->pdo);
        $correction = new Correction($this->pdo);
        $created = $conversation->create($this->userA, 'private', 'text');
        $conversationId = $conversation->internalId($this->userA, $created['public_id']);
        self::assertNotNull($conversationId);
        $createdMessage = $message->create($conversationId, 'user', 'text', 'secret');
        $correction->create(
            (int) $message->internalId($conversationId, $createdMessage['public_id']),
            'secret',
            'private secret',
            'test'
        );

        self::assertNull($conversation->find($this->userB, $created['public_id']));
        self::assertNull($conversation->internalId($this->userB, $created['public_id']));
        self::assertNull($message->internalId($conversationId, 'not-the-message'));
        self::assertSame([], $correction->list($conversation->internalId($this->userB, $created['public_id']) ?? 0));
        self::assertNotSame('', $createdMessage['public_id']);
    }

    public function testSqlInjectionIdentifiersDoNotEscapeOwnershipQueries(): void
    {
        $conversation = new Conversation($this->pdo);
        $created = $conversation->create($this->userA, 'private', 'text');
        $injection = "' OR 1=1 -- ";
        $message = new Message($this->pdo);
        $conversationId = $conversation->internalId($this->userA, $created['public_id']);
        $message->create($conversationId, 'user', 'text', "'; DROP TABLE users; --");

        self::assertNull($conversation->find($this->userB, $injection));
        self::assertNull($conversation->find($this->userA, $injection));
        self::assertNull($conversation->internalId($this->userA, $injection));
        self::assertNotNull($conversation->find($this->userA, $created['public_id']));
        self::assertSame(1, (int) $this->pdo->query('SELECT COUNT(*) FROM messages')->fetchColumn());
        self::assertSame(2, (int) $this->pdo->query('SELECT COUNT(*) FROM users')->fetchColumn());
    }

    public function testForeignCallCannotBeEnded(): void
    {
        $userAId = $this->internalUserId($this->userA);
        $insert = $this->pdo->prepare(
            "INSERT INTO call_sessions(public_id,user_id,status,reserved_seconds,started_at) VALUES(?,?, 'active',60,UTC_TIMESTAMP())"
        );
        $publicCall = Ulid::generate();
        $insert->execute([$publicCall, $userAId]);
        $config = new Config([
            'app' => ['calls_enabled' => true],
            'limits' => ['max_call_seconds_per_segment' => 60],
        ]);
        $http = new class implements HttpClient {
            public function postJson(string $url, array $headers, array $body): array
            {
                return ['name' => 'unused'];
            }
        };
        $service = new CallLifecycle($this->pdo, $config, new Clock(), new GeminiTokenService($config, $http, new Clock()));

        $this->expectException(Http::class);
        $this->expectExceptionMessage('Resource not found');
        $service->end($this->userB, $publicCall, 'idor-end');
    }

    public function testAccountDeletionRemovesEveryOwnedRowAndLeavesAudit(): void
    {
        $userId = $this->internalUserId($this->userA);
        $conversation = new Conversation($this->pdo);
        $created = $conversation->create($this->userA, 'delete me', 'text');
        $conversationId = $conversation->internalId($this->userA, $created['public_id']);
        $message = new Message($this->pdo);
        $messageId = $message->create($conversationId, 'user', 'text', 'private');
        $messageInternalId = (int) $message->internalId($conversationId, $messageId['public_id']);
        $correctionId = (new Correction($this->pdo))->create(
            $messageInternalId,
            'private',
            'private',
            'test'
        )['id'];
        $callId = Ulid::generate();
        $insert = $this->pdo->prepare(
            "INSERT INTO call_sessions(public_id,user_id,status,reserved_seconds) VALUES(?,?, 'settled',1)"
        );
        $insert->execute([$callId, $userId]);
        $callInternalId = (int) $this->pdo->lastInsertId();
        $this->pdo->prepare('INSERT INTO usage_ledger(user_id,call_session_id,entry_type,seconds) VALUES(?,?,?,?)')
            ->execute([$userId, $callInternalId, 'reserve', -1]);
        $this->pdo->prepare('INSERT INTO idempotency_keys(user_id,`key`,endpoint) VALUES(?,?,?)')
            ->execute([$userId, 'delete-test', '/calls/start']);
        $this->pdo->prepare('INSERT INTO mail_queue(user_id,kind) VALUES(?,?)')->execute([$userId, 'welcome']);

        (new AccountDeletion($this->pdo))->delete($this->userA);

        foreach (['conversations', 'messages', 'corrections', 'call_sessions', 'usage_ledger', 'idempotency_keys', 'mail_queue', 'users'] as $table) {
            if (in_array($table, ['messages', 'corrections'], true)) {
                $column = $table === 'messages' ? 'id' : 'id';
                $value = $table === 'messages' ? $messageInternalId : $correctionId;
                $query = $this->pdo->prepare("SELECT COUNT(*) FROM {$table} WHERE {$column}=?");
                $query->execute([$value]);
                $count = $query->fetchColumn();
            } else {
                $query = $this->pdo->prepare("SELECT COUNT(*) FROM {$table} WHERE " . ($table === 'users' ? 'id' : 'user_id') . '=?');
                $count = $query->execute([$userId]) ? $query->fetchColumn() : 0;
            }
            self::assertSame(0, (int) $count, $table . ' still contains deleted data');
        }
        $audit = $this->pdo->prepare('SELECT COUNT(*) FROM audit_log WHERE user_id=? AND event=?');
        $audit->execute([$userId, 'account_deleted']);
        self::assertSame(1, (int) $audit->fetchColumn());
    }

    private function createUser(string $suffix): string
    {
        $public = Ulid::generate();
        $statement = $this->pdo->prepare('INSERT INTO users(public_id,google_sub,email,name) VALUES(?,?,?,?)');
        $statement->execute([$public, $suffix . '-' . bin2hex(random_bytes(4)), $suffix . '@example.test', $suffix]);
        return $public;
    }

    private function internalUserId(string $public): int
    {
        $query = $this->pdo->prepare('SELECT id FROM users WHERE public_id=?');
        $query->execute([$public]);
        return (int) $query->fetchColumn();
    }
}
