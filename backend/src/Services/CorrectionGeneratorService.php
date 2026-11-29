<?php

declare(strict_types=1);

namespace Tolkora\Services;

use Tolkora\Core\Config;
use Tolkora\Http\HttpClient;

/**
 * CorrectionGeneratorService
 *
 * Sends a student message to Gemini and asks it to identify grammar/vocabulary
 * mistakes and return a structured correction.
 *
 * Returns null when the sentence has no errors worth correcting.
 */
final class CorrectionGeneratorService
{
    private const SYSTEM_PROMPT = <<<'PROMPT'
You are an English grammar correction assistant for a language learning app.

Your task:
1. Read the student's message.
2. If there is a grammar, vocabulary, or phrasing mistake worth noting, return ONLY a valid JSON object in this exact shape:
   {"original":"<the erroneous phrase>","corrected":"<the corrected phrase>","explanation":"<one clear sentence explaining why>"}
3. If the message is already correct, or the error is too minor to mention, return ONLY the word: null

Rules:
- Output ONLY the JSON object or the word null — no extra text, no markdown, no code fences.
- Keep explanations short (one sentence, ≤ 20 words).
- Focus on the most important mistake. Do not list multiple.
- Preserve the student's intended meaning.
PROMPT;

    public function __construct(
        private readonly Config $config,
        private readonly HttpClient $http,
    ) {
    }

    /**
     * Analyse a student message and return a correction or null.
     *
     * @param  string     $content   The student's raw message text.
     * @return array{original:string,corrected:string,explanation:string}|null
     */
    public function request(string $content, ?string $model = null): array
    {
        $model  = $model ?? (string) $this->config->get('gemini.chat_model', 'gemini-2.5-flash-lite');
        $apiKey = (string) $this->config->get('gemini.api_key', '');
        $url    = sprintf(
            '%s/v1beta/models/%s:generateContent',
            rtrim((string) $this->config->get('gemini.api_base', 'https://generativelanguage.googleapis.com'), '/'),
            rawurlencode($model)
        );

        $body = [
            'system_instruction' => [
                'parts' => [['text' => self::SYSTEM_PROMPT]],
            ],
            'contents'         => [
                ['role' => 'user', 'parts' => [['text' => $content]]],
            ],
            'generationConfig' => [
                'maxOutputTokens' => 120,
                'temperature'     => 0.2,   // low temp = deterministic corrections
            ],
        ];

        return ['url' => $url, 'headers' => ['x-goog-api-key: ' . $apiKey], 'body' => $body];
    }

    public function generate(string $content, ?string $model = null): ?array
    {
        $req = $this->request($content, $model);
        return $this->parse($this->http->postJson($req['url'], $req['headers'], $req['body']));
    }

    /**
     * @param  array<string,mixed> $response Decoded Gemini response
     * @return array{original:string,corrected:string,explanation:string}|null
     */
    public function parse(array $response): ?array
    {
        $raw = trim($response['candidates'][0]['content']['parts'][0]['text'] ?? '');

        if ($raw === '' || strtolower($raw) === 'null') {
            return null;
        }

        // Strip possible markdown code fences in case the model disobeys
        $raw = preg_replace('/^```json?\s*/i', '', $raw) ?? $raw;
        $raw = preg_replace('/```\s*$/i', '', $raw) ?? $raw;
        $raw = trim($raw);

        $decoded = json_decode($raw, true);
        if (!is_array($decoded) && preg_match('/\{[^{}]*\}/s', $raw, $first) === 1) {
            // Some models return several JSON objects (one per mistake): keep the first one.
            $decoded = json_decode($first[0], true);
        }
        if (
            !is_array($decoded) ||
            !isset($decoded['original'], $decoded['corrected'], $decoded['explanation']) ||
            !is_string($decoded['original']) ||
            !is_string($decoded['corrected']) ||
            !is_string($decoded['explanation'])
        ) {
            // Model gave garbage — treat as "no correction"
            return null;
        }

        return [
            'original'    => $decoded['original'],
            'corrected'   => $decoded['corrected'],
            'explanation' => $decoded['explanation'],
        ];
    }
}
