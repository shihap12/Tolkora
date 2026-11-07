<?php

declare(strict_types=1);

namespace Tolkora\Exceptions;

final class Validation extends Http
{
    public function __construct(string $m = 'Invalid request', array $d = [])
    {
        parent::__construct('VALIDATION_ERROR', $m, 422, $d);
    }
}
