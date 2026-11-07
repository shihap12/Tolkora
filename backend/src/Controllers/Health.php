<?php

declare(strict_types=1);

namespace Tolkora\Controllers;

use Tolkora\Core\{Request,Response};

final class Health extends ApiController
{
    public function __invoke(Request $r, array $p = []): never
    {
        Response::json(['status' => 'ok'], $this->id($r));
    }

    public function ready(Request $r, array $p = []): never
    {
        try {
            $this->db->ping();
            Response::json(['status' => 'ready'], $this->id($r));
        } catch (\Throwable) {
            Response::error('NOT_READY', 'Service unavailable', $this->id($r), 503);
        }
    }
}
