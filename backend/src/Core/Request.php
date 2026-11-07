<?php

declare(strict_types=1);

namespace Tolkora\Core;

use Tolkora\Exceptions\Http;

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
        public readonly string $remoteAddress = 'unknown',
    ) {
    }

    public static function capture(?string $raw = null): self
    {
        $headers = [];
        foreach ($_SERVER as $key => $value) {
            if (str_starts_with($key, 'HTTP_')) {
                $headers[strtolower(str_replace('_', '-', substr($key, 5)))] = (string) $value;
            }
        }
        if (isset($_SERVER['CONTENT_TYPE'])) {
            $headers['content-type'] = (string) $_SERVER['CONTENT_TYPE'];
        }
        $raw ??= file_get_contents('php://input') ?: '';
        $max = 65536;
        if (strlen($raw) > $max) {
            throw new Http('PAYLOAD_TOO_LARGE', 'Request body is too large', 413);
        }
        $body = [];
        if ($raw !== '') {
            $contentType = strtolower((string) ($headers['content-type'] ?? ''));
            if (!str_starts_with($contentType, 'application/json')) {
                throw new Http('INVALID_CONTENT_TYPE', 'JSON requests are required', 415);
            }
            $decoded = json_decode($raw, true);
            if (!is_array($decoded) || json_last_error() !== JSON_ERROR_NONE) {
                throw new Http('INVALID_JSON', 'Invalid JSON body', 400);
            }
            $body = $decoded;
        }
        $path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
        $apiPrefix = strpos($path, '/api/v1');
        if ($apiPrefix !== false) {
            $path = substr($path, $apiPrefix);
        }
        return new self($_SERVER['REQUEST_METHOD'] ?? 'GET', $path, $headers, $_GET, $body, null, $_COOKIE, (string) ($_SERVER['REMOTE_ADDR'] ?? 'unknown'));
    }

    public function withUser(string $id): self
    {
        return new self($this->method, $this->path, $this->headers, $this->query, $this->body, $id, $this->cookies, $this->remoteAddress);
    }
}
