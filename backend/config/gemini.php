<?php

declare(strict_types=1);

$models = static function (string $envKey, string $default): array {
    $raw = (string) (\Tolkora\Core\Env::get($envKey) ?: $default);
    return array_values(array_unique(array_filter(array_map('trim', explode(',', $raw)))));
};

return [
    'api_key' => \Tolkora\Core\Env::get('GEMINI_API_KEY') ?: '',
    'live_model' => \Tolkora\Core\Env::get('GEMINI_LIVE_MODEL') ?: 'models/gemini-3.5-transcribe-live',
    // Models are tried in the listed order; the first one that answers wins and one that fails (quota, overload, ...)
    // is skipped for a while. Text chat and voice calls have SEPARATE lists, so a busy text chat does not use up the
    // model a voice call starts with (and the other way round). All of them were tested: fast, no errors, valid corrections.
    'chat_models' => $models('GEMINI_CHAT_MODELS', 'gemini-2.5-flash-lite,gemini-3.5-flash-lite,gemini-3.1-flash-lite'),
    'voice_models' => $models('GEMINI_VOICE_MODELS', 'gemini-3.5-flash-lite,gemini-2.5-flash-lite,gemini-3.1-flash-lite'),
    'chat_model' => \Tolkora\Core\Env::get('GEMINI_CHAT_MODEL') ?: 'gemini-3.5-flash-lite',
    // Base URL of the Gemini REST API. Only change it to point at a proxy or a test double (GEMINI_API_BASE).
    'api_base' => rtrim(\Tolkora\Core\Env::get('GEMINI_API_BASE') ?: 'https://generativelanguage.googleapis.com', '/'),
    'token_url' => 'https://generativelanguage.googleapis.com/v1beta/auth_tokens',
    'system_instruction' => "You are Tolkora, a friendly English conversation partner. Speak simple, natural English. Reply in one or two short sentences. Ask a follow-up question to keep the student talking. Do NOT correct the student's mistakes during the conversation; corrections are shown separately.",
];
