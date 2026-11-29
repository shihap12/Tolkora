<?php

declare(strict_types=1);

namespace Tolkora\Core;

/**
 * Reads backend/.env into memory.
 *
 * Values are NOT pushed into the process environment with putenv(): Apache on Windows (and any threaded PHP) shares
 * one process environment between all concurrent requests, and PHP restores it at the end of every request, so a
 * request could find its settings (DB_USER, GEMINI_API_KEY, ...) missing while another request was finishing.
 * Real server environment variables still take priority over the file.
 */
final class Env
{
    /** @var array<string,string> */
    private static array $vars = [];

    public static function load(string $file): void
    {
        self::$vars = [];
        if (!is_file($file)) {
            return;
        }
        foreach (file($file, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) ?: [] as $line) {
            $line = trim($line);
            if ($line === '' || str_starts_with($line, '#') || !str_contains($line, '=')) {
                continue;
            }
            [$k, $v] = explode('=', $line, 2);
            $k = trim($k);
            $v = trim($v);
            if (($v[0] ?? '') === '"' && str_ends_with($v, '"')) {
                $v = substr($v, 1, -1);
            }
            self::$vars[$k] = $v;
        }
    }

    /** @return string|false the value, or false when the setting does not exist (same contract as getenv()) */
    public static function get(string $name): string|false
    {
        $real = getenv($name);
        if ($real !== false) {
            return $real;
        }
        return self::$vars[$name] ?? false;
    }
}
