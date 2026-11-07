<?php

declare(strict_types=1);

namespace Tolkora\Controllers;

use Tolkora\Core\{Request,Response};

final class Me extends ApiController
{
    public function __invoke(Request $r, array $p = []): never
    {
        $id = $this->auth($r);
        $s = $this->db->pdo()->prepare('SELECT public_id,email,name,picture_url,role,created_at,last_login_at FROM users WHERE public_id=?');
        $s->execute([$id]);
        $u = $s->fetch();
        if (!$u) {
            Response::error('NOT_FOUND', 'Resource not found', $this->id($r), 404);
        }Response::json($u, $this->id($r));
    }
}
