<?php

declare(strict_types=1);

namespace Tolkora\Core;

final class Ulid
{
    public static function generate(): string
    {
        return strtoupper(bin2hex(random_bytes(16)));
    }
}
