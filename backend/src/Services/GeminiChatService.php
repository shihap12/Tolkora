<?php

declare(strict_types=1);

namespace Tolkora\Services;

use Tolkora\Core\Config;
use Tolkora\Http\HttpClient;

/**
 * GeminiChatService
 *
 * Sends a conversation history to the Gemini Chat API (generateContent)
 * and returns the AI's text reply.
 *
 * Model: GEMINI_CHAT_MODEL (default: gemini-2.5-flash-lite)
 * System instruction: defined in config/gemini.php
 *
 * The service builds a full conversation history so the AI has context.
 * It never stores anything — persistence is the caller's responsibility.
 */
final class GeminiChatService
{
    public function __construct(
        private readonly Config $config,
        private readonly HttpClient $http,
    ) {
    }

    /**
     * Ask the AI for a reply.
     *
     * @param  string        $userMessage   The latest message from the student.
     * @param  array<array>  $history       Previous messages: [['role'=>'user'|'model','content'=>'...'], ...]
     * @return string        The AI's text reply.
     * @throws \RuntimeException on network or API error.
     */
    public function request(string $userMessage, array $history = [], ?string $model = null): array
    {
        $model  = $model ?? (string) $this->config->get('gemini.chat_model', 'gemini-2.5-flash-lite');
        $apiKey = (string) $this->config->get('gemini.api_key', '');
        $url    = sprintf(
            '%s/v1beta/models/%s:generateContent',
            rtrim((string) $this->config->get('gemini.api_base', 'https://generativelanguage.googleapis.com'), '/'),
            rawurlencode($model)
        );

        $systemInstruction = (string) $this->config->get(
            'gemini.system_instruction',
            'You are Tolkora, a friendly English conversation partner.'
        );

        // Build Gemini's "contents" array from history + new message
        $contents = [];
        foreach ($history as $msg) {
            $role = ($msg['role'] ?? 'user') === 'assistant' ? 'model' : 'user';
            $contents[] = [
                'role'  => $role,
                'parts' => [['text' => (string) ($msg['content'] ?? '')]],
            ];
        }
        $contents[] = [
            'role'  => 'user',
            'parts' => [['text' => $userMessage]],
        ];

        $body = [
            'system_instruction' => [
                'parts' => [['text' => $systemInstruction]],
            ],
            'contents'           => $contents,
            'generationConfig'   => [
                'maxOutputTokens' => 300,
                'temperature'     => 0.9,
            ],
        ];

        return ['url' => $url, 'headers' => ['x-goog-api-key: ' . $apiKey], 'body' => $body];
    }

    /** @param array<string,mixed> $response Decoded Gemini response */
    public function parse(array $response): string
    {
        // Extract text from Gemini's response envelope
        $text = $response['candidates'][0]['content']['parts'][0]['text'] ?? null;
        if (!is_string($text) || $text === '') {
            throw new \RuntimeException('Empty response from Gemini chat model');
        }

        return trim($text);
    }

    public function chat(string $userMessage, array $history = [], ?string $model = null): string
    {
        $req = $this->request($userMessage, $history, $model);
        return $this->parse($this->http->postJson($req['url'], $req['headers'], $req['body']));
    }
}
