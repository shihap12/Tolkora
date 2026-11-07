<?php

declare(strict_types=1);

namespace Tolkora\Core;

final class Request
{
    public function __construct(
        public readonly string $method,
        public readonly string $path,
        public readonly array $headers,
        public readonly array $query,
        public readonly array $body,
        public readonly ?string $userId = null,
        public readonly array $cookies = [],
    ) {
    }

    public static function capture(): self
    {
        $headers = [];
        foreach ($_SERVER as $key => $value) {
            if (str_starts_with($key, 'HTTP_')) {
                $headers[strtolower(str_replace('_', '-', $key))] = $value;
            }
        }
        $raw = file_get_contents('php://input') ?: '';
        $body = json_decode($raw, true);
        return new self($_SERVER['REQUEST_METHOD'] ?? 'GET', parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/', $headers, $_GET, is_array($body) ? $body : [], null, $_COOKIE);
    }

    public function withUser(string $id): self
    {
        return new self($this->method, $this->path, $this->headers, $this->query, $this->body, $id, $this->cookies);
    }
}
