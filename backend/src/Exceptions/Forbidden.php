<?php

declare(strict_types=1);

namespace Tolkora\Exceptions;

final class Forbidden extends Http
{
    public function __construct(string $message = 'Forbidden')
    {
        parent::__construct('FORBIDDEN', $message, 403);
    }
}
