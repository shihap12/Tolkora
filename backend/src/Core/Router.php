<?php

declare(strict_types=1);

namespace Tolkora\Core;

final class Router
{
    private array $routes = [];
    public function add(string $method, string $path, callable $handler): void
    {
        $this->routes[] = [strtoupper($method),$path,$handler];
    }

    public function dispatch(Request $r): mixed
    {
        foreach ($this->routes as [$m,$p,$h]) {
            $pattern = preg_replace('#\{([A-Za-z_][A-Za-z0-9_]*)\}#', '(?P<$1>[^/]+)', $p);
            $re = '#^' . $pattern . '$#';
            if ($m === $r->method && preg_match($re, $r->path, $matches)) {
                $params = array_filter($matches, 'is_string', ARRAY_FILTER_USE_KEY);
                return $h($r, $params);
            }
        } Response::error('NOT_FOUND', 'Resource not found', (string) ($r->headers['x-request-id'] ?? 'unknown'), 404);
    }
}
