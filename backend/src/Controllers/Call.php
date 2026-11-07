<?php

declare(strict_types=1);

namespace Tolkora\Controllers;

use Tolkora\Core\{Request,Response,Session,Database};
use Tolkora\Services\CallLifecycle;

final class Call extends ApiController
{
    public function __construct(Database $db, Session $session, private CallLifecycle $calls)
    {
        parent::__construct($db, $session);
    }
    public function start(Request $r, array $p = []): never
    {
        $this->validateCallBody($r);
        $u = $this->auth($r);
        $s = (int)($r->body['seconds'] ?? 0);
        $x = $this->calls->start($u, $r->headers['idempotency-key'] ?? null, $s);
        Response::json($x, $this->id($r), 201);
    }
    public function renew(Request $r, array $p = []): never
    {
        $this->validateCallBody($r);
        $x = $this->calls->renew($this->auth($r), (string)$p['id'], $r->headers['idempotency-key'] ?? null, (int)($r->body['seconds'] ?? 0));
        Response::json($x, $this->id($r));
    }
    public function end(Request $r, array $p = []): never
    {
        $x = $this->calls->end($this->auth($r), (string)$p['id'], $r->headers['idempotency-key'] ?? null);
        Response::json($x, $this->id($r));
    }

    private function validateCallBody(Request $request): void
    {
        $this->validateBody($request, ['seconds']);
        if (
            array_key_exists('seconds', $request->body) && (!is_int($request->body['seconds'])
            || $request->body['seconds'] < 1 || $request->body['seconds'] > 540)
        ) {
            \Tolkora\Core\Response::error('VALIDATION_ERROR', 'Invalid seconds', $this->id($request), 422);
        }
    }
}
