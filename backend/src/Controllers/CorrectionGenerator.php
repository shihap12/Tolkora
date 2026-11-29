<?php

declare(strict_types=1);

namespace Tolkora\Controllers;

use Tolkora\Core\{Request, Response, Database, Session};
use Tolkora\Repositories\{Conversation as ConvRepo, Message as MsgRepo, Correction as CorrRepo};
use Tolkora\Services\AiReplyService;
use Tolkora\Exceptions\{Http, Validation};

/**
 * CorrectionGenerator controller — POST /api/v1/corrections/generate
 *
 * Takes a message_id (must belong to the authenticated user) and uses the
 * AI to generate a correction suggestion.  Returns the saved correction or
 * {"correction": null} when no mistake is found.
 */
final class CorrectionGenerator extends ApiController
{
    public function __construct(
        Database $db,
        Session $session,
        private readonly ConvRepo $conversations,
        private readonly MsgRepo $messages,
        private readonly CorrRepo $corrections,
        private readonly AiReplyService $ai,
    ) {
        parent::__construct($db, $session);
    }

    public function __invoke(Request $r, array $p = []): never
    {
        $userId = $this->auth($r);

        // ── Validate body ─────────────────────────────────────────────────
        $this->validateBody($r, ['conversation_id', 'message_id', 'content']);

        $conversationId = $r->body['conversation_id'] ?? null;
        $messageId      = $r->body['message_id']      ?? null;
        $content        = $r->body['content']         ?? null;

        if (!is_string($conversationId) || $conversationId === '') {
            throw new Validation('conversation_id is required', ['field' => 'conversation_id']);
        }
        if (!is_string($messageId) || $messageId === '') {
            throw new Validation('message_id is required', ['field' => 'message_id']);
        }
        if (!is_string($content) || trim($content) === '') {
            throw new Validation('content is required', ['field' => 'content']);
        }

        // ── IDOR check: conversation must belong to user ──────────────────
        $convInternalId = $this->conversations->internalId($userId, $conversationId);
        if (!$convInternalId) {
            Response::error('NOT_FOUND', 'Conversation not found', $this->id($r), 404);
        }

        // ── Verify message belongs to this conversation ───────────────────
        $msgInternalId = $this->messages->internalId($convInternalId, $messageId);
        if (!$msgInternalId) {
            Response::error('NOT_FOUND', 'Message not found', $this->id($r), 404);
        }

        // ── Ask AI for correction ─────────────────────────────────────────
        try {
            $corrData = $this->ai->correct(trim($content));
        } catch (\Throwable $e) {
            Response::error('AI_UNAVAILABLE', 'AI service temporarily unavailable', $this->id($r), 503);
        }

        if ($corrData === null) {
            Response::json(['correction' => null], $this->id($r));
        }

        // ── Persist and return ────────────────────────────────────────────
        $correction = $this->corrections->create(
            $msgInternalId,
            $corrData['original'],
            $corrData['corrected'],
            $corrData['explanation']
        );

        Response::json(['correction' => $correction], $this->id($r), 201);
    }
}
