<?php

declare(strict_types=1);

namespace Tolkora\Services;

interface HttpClient
{
    public function postJson(string $url, array $headers, array $body): array;
}
