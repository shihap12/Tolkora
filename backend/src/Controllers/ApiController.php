<?php

declare(strict_types=1);

namespace Tolkora\Controllers;

use Tolkora\Core\{Request,Response,Database,Session,Ulid};
use Tolkora\Exceptions\{Unauthorized,Validation};

abstract class ApiController
{
    public function __construct(protected Database $db, protected Session $session)
    {
    }

    protected function auth(Request $r): string
    {
        $id = $this->session->userId();
        if (!$id) {
            throw new Unauthorized();
        }

            return $id;
    }

    protected function validateBody(Request $r, array $allowed): void
    {
        foreach ($r->body as $k => $_) {
            if (!in_array($k, $allowed, true)) {
                    throw new Validation('Unknown field', ['field' => $k]);
            }
        }
    }

    protected function id(Request $r): string
    {
        return (string)($r->headers['x-request-id'] ?? '');
    }
}
