<?php

declare(strict_types=1);

namespace Tolkora\Http;

interface HttpClient
{
    public function postJson(string $url, array $headers, array $body): array;
}
