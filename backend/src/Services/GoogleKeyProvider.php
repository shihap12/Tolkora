<?php

declare(strict_types=1);

namespace Tolkora\Services;

interface GoogleKeyProvider
{
    public function key(string $kid): string;
}
