<?php

declare(strict_types=1);

namespace Tolkora\Core;

final class Clock
{
    public function now(): \DateTimeImmutable
    {
        return new \DateTimeImmutable('now', new \DateTimeZone('UTC'));
    }
}
