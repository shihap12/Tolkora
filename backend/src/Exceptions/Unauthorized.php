<?php

declare(strict_types=1);

namespace Tolkora\Exceptions;

final class Unauthorized extends Http
{
    public function __construct(string $m = 'Authentication required')
    {
        parent::__construct('UNAUTHORIZED', $m, 401);
    }
}
