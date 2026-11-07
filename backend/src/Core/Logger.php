<?php

declare(strict_types=1);

namespace Tolkora\Core;

final class Logger
{
    public function __construct(private string $file)
    {
    }

    public function info(string $event, array $context = []): void
    {
        $context = array_diff_key($context, array_flip(['token','api_key','cookie','session_id','content']));
        file_put_contents($this->file, json_encode(['ts' => gmdate('c'),'event' => $event] + $context) . '
', FILE_APPEND | LOCK_EX);
    }
}
