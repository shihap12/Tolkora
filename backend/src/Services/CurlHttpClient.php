<?php

declare(strict_types=1);

namespace Tolkora\Services;

final class CurlHttpClient implements HttpClient
{
    public function postJson(string $url, array $headers, array $body): array
    {
        $ch = curl_init($url);
        if ($ch === false) {
            throw new \RuntimeException('HTTP client unavailable');
        }
        curl_setopt_array($ch, [CURLOPT_POST => true,CURLOPT_RETURNTRANSFER => true,CURLOPT_CONNECTTIMEOUT => 3,CURLOPT_TIMEOUT => 8,CURLOPT_HTTPHEADER => array_merge(['Content-Type: application/json'], $headers),CURLOPT_POSTFIELDS => json_encode($body, JSON_THROW_ON_ERROR)]);
        $raw = curl_exec($ch);
        $status = (int)curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
        $error = curl_error($ch);
        curl_close($ch);
        if ($raw === false || $status < 200 || $status >= 300) {
            throw new \RuntimeException('Gemini token request failed');
        }
        $decoded = json_decode((string)$raw, true);
        if (!is_array($decoded) || !isset($decoded['name'])) {
            throw new \RuntimeException('Invalid Gemini token response');
        }
        return $decoded;
    }
}
