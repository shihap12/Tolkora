<?php

declare(strict_types=1);

namespace Tolkora\Controllers;

use Tolkora\Core\{Request, Response};
use Tolkora\Services\AccountDeletion;

final class Account extends ApiController
{
    public function __construct(
        \Tolkora\Core\Database $db,
        \Tolkora\Core\Session $session,
        private AccountDeletion $deletion
    ) {
        parent::__construct($db, $session);
    }

    public function __invoke(Request $request, array $params = []): never
    {
        $this->deletion->delete($this->auth($request));
        $this->session->logout();
        Response::json(null, $this->id($request));
    }
}
