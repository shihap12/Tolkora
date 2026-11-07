<?php

declare(strict_types=1);

namespace Tolkora\Controllers;

use Tolkora\Core\{Request,Response};

final class Csrf extends ApiController
{
    public function __invoke(Request $r, array $p = []): never
    {
        $this->session->start();
        Response::json(['token' => $this->session->csrf()], $this->id($r));
    }
}
