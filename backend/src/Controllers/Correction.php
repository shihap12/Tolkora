<?php

declare(strict_types=1);

namespace Tolkora\Controllers;

use Tolkora\Core\{Request,Response};
use Tolkora\Repositories\{Conversation,Correction as Repo,Message};

final class Correction extends ApiController
{
    public function __construct(\Tolkora\Core\Database $db, \Tolkora\Core\Session $session, private Conversation $conversations, private Repo $repo, private Message $messages)
    {
        parent::__construct($db, $session);
    }

    public function list(Request $r, array $p = []): never
    {
        $cid = $this->conversations->internalId($this->auth($r), $p['id'] ?? '');
        if (!$cid) {
            Response::error('NOT_FOUND', 'Resource not found', $this->id($r), 404);
        }Response::json($this->repo->list($cid), $this->id($r));
    }

    public function create(Request $r, array $p = []): never
    {
        $cid = $this->conversations->internalId($this->auth($r), $p['id'] ?? '');
        if (!$cid) {
            Response::error('NOT_FOUND', 'Resource not found', $this->id($r), 404);
        }foreach ($r->body as $k => $_) {
            if (!in_array($k, ['message_id','original','corrected','explanation'], true)) {
                    Response::error('VALIDATION_ERROR', 'Unknown field', $this->id($r), 422);
            }
        }if (!is_string($r->body['message_id'] ?? null) || !is_string($r->body['original'] ?? null) || !is_string($r->body['corrected'] ?? null) || !is_string($r->body['explanation'] ?? null)) {
            Response::error('VALIDATION_ERROR', 'Invalid correction', $this->id($r), 422);
        }$mid = $this->messages->internalId($cid, $r->body['message_id']);
        if (!$mid) {
            Response::error('NOT_FOUND', 'Resource not found', $this->id($r), 404);
        }foreach (['original','corrected','explanation'] as $field) {
            if (mb_strlen($r->body[$field]) > 2000) {
                    Response::error('VALIDATION_ERROR', 'Invalid correction', $this->id($r), 422);
            }
        }Response::json($this->repo->create($mid, $r->body['original'], $r->body['corrected'], $r->body['explanation']), $this->id($r), 201);
    }
}
