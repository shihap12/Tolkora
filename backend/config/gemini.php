<?php

declare(strict_types=1);

return [
    'api_key' => getenv('GEMINI_API_KEY') ?: '',
    'live_model' => getenv('GEMINI_LIVE_MODEL') ?: 'gemini-3.5-transcribe-live',
    'chat_model' => getenv('GEMINI_CHAT_MODEL') ?: 'gemini-3.5-flash-lite',
    'token_url' => 'https://generativelanguage.googleapis.com/v1beta/auth_tokens',
    'system_instruction' => "You are Tolkora, a friendly English conversation partner. Speak simple, natural English. Reply in one or two short sentences. Ask a follow-up question to keep the student talking. Do NOT correct the student's mistakes during the conversation; corrections are shown separately.",
];
