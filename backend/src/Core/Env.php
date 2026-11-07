<?php

declare(strict_types=1);

namespace Tolkora\Core;

final class Env
{
    public static function load(string $file): void
    {
        if (!is_file($file)) {
            return;
        } foreach (file($file, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) ?: [] as $line) {
            $line = trim($line);
            if ($line === '' || str_starts_with($line, '#') || !str_contains($line, '=')) {
                continue;
            } [$k,$v] = explode('=', $line, 2);
            $v = trim($v);
            if (($v[0] ?? '') === '"' && str_ends_with($v, '"')) {
                $v = substr($v, 1, -1);
            } if (getenv($k) === false) {
                putenv($k . '=' . $v);
            }
        }
    }
}
