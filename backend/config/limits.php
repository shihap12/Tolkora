<?php

declare(strict_types=1);

return [
    'free_seconds_per_month' => 1800,
    'global_daily_budget_seconds' => 36000,
    'message_retention_days' => 90,
    'max_message_chars' => 2000,
    'max_body_bytes' => 65536,
    'max_call_seconds_per_segment' => 540,
    'mail_daily_cap' => (int) (getenv('MAIL_DAILY_CAP') ?: 90),
    'mail_throttle_microseconds' => (int) (getenv('MAIL_THROTTLE_MICROSECONDS') ?: 100000),
    'token_expiry_seconds' => 300,
    'token_start_window_seconds' => 60,
];
