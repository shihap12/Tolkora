<?php

declare(strict_types=1);

return [
    'free_seconds_per_period' => 108000, // 30 hours per user, renewed every ~15 days (1st and 16th)
    'global_daily_budget_seconds' => 36000,
    'message_retention_days' => 90,
    'max_message_chars' => 2000,
    'max_body_bytes' => 65536,
    'max_call_seconds_per_segment' => 540,
    'mail_daily_cap' => (int) (\Tolkora\Core\Env::get('MAIL_DAILY_CAP') ?: 90),
    'mail_throttle_microseconds' => (int) (\Tolkora\Core\Env::get('MAIL_THROTTLE_MICROSECONDS') ?: 100000),
    'voice_messages_per_day' => (int) (\Tolkora\Core\Env::get('VOICE_MESSAGES_PER_DAY') ?: 2000), // spoken turns per user per 24h (voice is also limited by call minutes)
    'chat_messages_per_day' => (int) (\Tolkora\Core\Env::get('CHAT_MESSAGES_PER_DAY') ?: 300), // AI text messages per user per 24h
    // Requests per window, per identity. [limit, window_seconds]. Override with RATE_<GROUP>_PER_MIN.
    'rate' => [
        'auth' => [(int) (\Tolkora\Core\Env::get('RATE_AUTH_PER_MIN') ?: 10), 60],
        'calls' => [(int) (\Tolkora\Core\Env::get('RATE_CALLS_PER_MIN') ?: 6), 60],
        'chat' => [(int) (\Tolkora\Core\Env::get('RATE_CHAT_PER_MIN') ?: 20), 60],
        'voice' => [(int) (\Tolkora\Core\Env::get('RATE_VOICE_PER_MIN') ?: 30), 60],
        'api' => [(int) (\Tolkora\Core\Env::get('RATE_API_PER_MIN') ?: 120), 60],
    ],
    'token_expiry_seconds' => 300,
    'token_start_window_seconds' => 30,
];
