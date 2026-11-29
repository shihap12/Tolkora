<?php

declare(strict_types=1);

namespace Tolkora\Controllers;

use Tolkora\Core\{Request,Response,Database,Session};
use Tolkora\Repositories\{Conversation as Repo,Message as MessageRepo};
use Tolkora\Validators\{Conversation as CV,Message as MV};
use Tolkora\Exceptions\Http;

final class Conversation extends ApiController
{
    public function __construct(Database $db, Session $session, private Repo $repo, private MessageRepo $messages)
    {
        parent::__construct($db, $session);
    }

    public function list(Request $r, array $p = []): never
    {
        Response::json($this->repo->list($this->auth($r)), $this->id($r));
    }

    public function create(Request $r, array $p = []): never
    {
        [$t,$m] = CV::create($r->body);
        $u = $this->auth($r);
        if (count($this->repo->list($u)) >= 100) {
            Response::error('LIMIT_REACHED', 'Conversation limit reached. Delete an old conversation first.', $this->id($r), 429);
        }
        Response::json($this->repo->create($u, $t, $m), $this->id($r), 201);
    }

    public function show(Request $r, array $p = []): never
    {
        $x = $this->repo->find($this->auth($r), $p['id'] ?? '');
        if (!$x) {
            Response::error('NOT_FOUND', 'Resource not found', $this->id($r), 404);
        }Response::json($x, $this->id($r));
    }

    public function update(Request $r, array $p = []): never
    {
        [$t,$m] = CV::update($r->body);
        $x = $this->repo->update($this->auth($r), $p['id'] ?? '', $t, $m);
        if (!$x) {
            Response::error('NOT_FOUND', 'Resource not found', $this->id($r), 404);
        }Response::json($x, $this->id($r));
    }

    public function delete(Request $r, array $p = []): never
    {
        if (!$this->repo->delete($this->auth($r), $p['id'] ?? '')) {
            Response::error('NOT_FOUND', 'Resource not found', $this->id($r), 404);
        }Response::json(null, $this->id($r));
    }

    public function messages(Request $r, array $p = []): never
    {
        $u = $this->auth($r);
        $cid = $this->repo->internalId($u, $p['id'] ?? '');
        if (!$cid) {
            Response::error('NOT_FOUND', 'Resource not found', $this->id($r), 404);
        }Response::json($this->messages->list($cid), $this->id($r));
    }

    public function deleteMessage(Request $r, array $p = []): never
    {
        $cid = $this->repo->internalId($this->auth($r), $p['id'] ?? '');
        if (!$cid || !$this->messages->delete($cid, $p['message_id'] ?? '')) {
            Response::error('NOT_FOUND', 'Resource not found', $this->id($r), 404);
        }Response::json(null, $this->id($r));
    }

    public function addMessage(Request $r, array $p = []): never
    {
        $u = $this->auth($r);
        $cid = $this->repo->internalId($u, $p['id'] ?? '');
        if (!$cid) {
            Response::error('NOT_FOUND', 'Resource not found', $this->id($r), 404);
        }[$role,$source,$content] = MV::create($r->body);
        Response::json($this->messages->create($cid, $role, $source, $content), $this->id($r), 201);
    }
}
