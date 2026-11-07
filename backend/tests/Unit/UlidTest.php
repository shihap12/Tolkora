<?php

declare(strict_types=1);

namespace Tolkora\Tests\Unit;

use PHPUnit\Framework\TestCase;
use Tolkora\Core\Ulid;

final class UlidTest extends TestCase
{
    public function testUniqueIds(): void
    {
        $this->assertNotSame(Ulid::generate(), Ulid::generate());
    }
}
