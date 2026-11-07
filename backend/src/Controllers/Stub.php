<?php

declare(strict_types=1);

namespace Tolkora\Controllers;

use Tolkora\Core\{Request,Response};

final class Stub extends ApiController
{
    public function __invoke(Request $r, array $p = []): never
    {
        Response::error('NOT_IMPLEMENTED', 'This endpoint is not enabled yet', $this->id($r), 501);
    }
}
