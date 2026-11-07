<?php

declare(strict_types=1);

namespace Tolkora\Core;

final class Response
{
    public static function json(mixed $data, string $requestId, int $status = 200): never
    {
        http_response_code($status);
        header('Content-Type: application/json; charset=utf-8');
        header('X-Request-Id: ' . $requestId);
        echo json_encode(['ok' => true,'data' => $data,'meta' => ['request_id' => $requestId]], JSON_UNESCAPED_SLASHES);
        exit;
    }

    public static function error(string $code, string $message, string $requestId, int $status = 400, array $details = []): never
    {
        http_response_code($status);
        header('Content-Type: application/json; charset=utf-8');
        header('X-Request-Id: ' . $requestId);
        echo json_encode(['ok' => false,'error' => ['code' => $code,'message' => $message,'details' => $details],'meta' => ['request_id' => $requestId]], JSON_UNESCAPED_SLASHES);
        exit;
    }
}
