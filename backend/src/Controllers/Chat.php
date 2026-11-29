<?php

declare(strict_types=1);

namespace Tolkora\Controllers;

use Tolkora\Core\{Request, Response, Database, Session};
use Tolkora\Repositories\{Conversation as ConvRepo, Message as MsgRepo, Correction as CorrRepo};
use Tolkora\Services\AiReplyService;
use Tolkora\Exceptions\{Http, Validation};

/**
 * Chat controller — POST /api/v1/chat
 *
 * Receives a conversation_id + message from the student, calls GeminiChatService,
 * stores both messages (user + assistant), optionally auto-generates a correction,
 * and returns the AI reply.
 */
final class Chat extends ApiController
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
        $allowed = ['conversation_id', 'message', 'source'];
        $this->validateBody($r, $allowed);

        $conversationId = $r->body['conversation_id'] ?? null;
        $message        = $r->body['message']         ?? null;
        $source         = $r->body['source']          ?? 'text';
        if (!in_array($source, ['text', 'voice'], true)) {
            throw new Validation('source must be text or voice', ['field' => 'source']);
        }

        if (!is_string($conversationId) || $conversationId === '') {
            throw new Validation('conversation_id is required', ['field' => 'conversation_id']);
        }
        if (!is_string($message) || trim($message) === '') {
            throw new Validation('message is required', ['field' => 'message']);
        }
        $message = trim($message);
        if (mb_strlen($message) > 2000) {
            throw new Validation('message too long (max 2000 chars)', ['field' => 'message']);
        }

        // ── Verify conversation belongs to this user ──────────────────────
        $internalId = $this->conversations->internalId($userId, $conversationId);
        if (!$internalId) {
            Response::error('NOT_FOUND', 'Conversation not found', $this->id($r), 404);
        }

        // ── Load recent history (last 20 messages for context) ────────────
        $history = array_slice($this->messages->list($internalId), -20);

        // ── Ask Gemini ────────────────────────────────────────────────────
        // The reply and the correction come from the first model that answers (see ModelPool / AiReplyService).
        try {
            $ai = $this->ai->reply($message, $history, $source);
        } catch (\Throwable $e) {
            error_log('AI unavailable: ' . $e->getMessage());
            Response::error('AI_UNAVAILABLE', 'AI service temporarily unavailable', $this->id($r), 503);
        }
        $reply = $ai['reply'];
        $corrData = $ai['correction'];

        // ── Persist: user message first, then AI reply ────────────────────
        $userMsg = $this->messages->create($internalId, 'user', $source, $message);
        $aiMsg   = $this->messages->create($internalId, 'assistant', $source, $reply);

        // ── Auto-generate correction from the user's message ─────────────
        $correction = null;
        try {
            if ($corrData !== null) {
                $msgInternalId = $this->messages->internalId($internalId, $userMsg['public_id']);
                if ($msgInternalId) {
                    $correction = $this->corrections->create(
                        $msgInternalId,
                        $corrData['original'],
                        $corrData['corrected'],
                        $corrData['explanation']
                    );
                }
            }
        } catch (\Throwable) {
            // Correction failure is non-fatal — the chat reply still goes out
        }

        Response::json([
            'reply'      => $reply,
            'message'    => $aiMsg,
            'correction' => $correction,
        ], $this->id($r), 201);
    }
}
