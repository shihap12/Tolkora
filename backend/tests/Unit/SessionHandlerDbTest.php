<?php

declare(strict_types=1);

namespace Tolkora\Tests\Unit;

use PDO;
use PHPUnit\Framework\TestCase;
use Tolkora\Core\SessionHandlerDb;

final class SessionHandlerDbTest extends TestCase
{
    private PDO $pdo;

    protected function setUp(): void
    {
        if (!in_array('sqlite', PDO::getAvailableDrivers(), true)) {
            self::markTestSkipped('pdo_sqlite is not installed');
        }
        $this->pdo = new PDO('sqlite::memory:', null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
        $this->pdo->exec('CREATE TABLE sessions(id TEXT PRIMARY KEY, data TEXT, last_activity INTEGER, expires_at INTEGER)');
    }

    public function testIdleSessionIsRejectedAndDeleted(): void
    {
        $handler = new SessionHandlerDb($this->pdo, 604800, 3600);
        $this->pdo->prepare('INSERT INTO sessions VALUES(?,?,?,?)')->execute(['old', 'x', time() - 7200, time() + 1000]);
        self::assertSame('', $handler->read('old'));
        self::assertSame(0, (int) $this->pdo->query("SELECT COUNT(*) FROM sessions WHERE id='old'")->fetchColumn());
    }

    public function testActiveSessionIsReadAndTouched(): void
    {
        $handler = new SessionHandlerDb($this->pdo, 604800, 3600);
        $this->pdo->prepare('INSERT INTO sessions VALUES(?,?,?,?)')->execute(['fresh', 'payload', time() - 60, time() + 1000]);
        self::assertSame('payload', $handler->read('fresh'));
        self::assertGreaterThan(time() - 5, (int) $this->pdo->query("SELECT last_activity FROM sessions WHERE id='fresh'")->fetchColumn());
    }

    public function testAbsoluteExpiryIsStillEnforced(): void
    {
        $handler = new SessionHandlerDb($this->pdo, 604800, 3600);
        $this->pdo->prepare('INSERT INTO sessions VALUES(?,?,?,?)')->execute(['expired', 'x', time(), time() - 10]);
        self::assertSame('', $handler->read('expired'));
    }
}
