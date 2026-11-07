<?php

declare(strict_types=1);

namespace Tolkora\Controllers;

use Tolkora\Core\{Database,Request,Response,Session};
use Tolkora\Services\CallLifecycle;

final class Usage extends ApiController
{
    public function __construct(Database $db, Session $session, private CallLifecycle $calls)
    {
        parent::__construct($db, $session);
    }
    public function __invoke(Request $request, array $params = []): never
    {
        Response::json($this->calls->usage($this->auth($request)), $this->id($request));
    }
}
