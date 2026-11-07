<?php

declare(strict_types=1);

namespace Tolkora\Services;

use Tolkora\Core\Clock;
use Tolkora\Core\Config;
use Tolkora\Exceptions\Unauthorized;

final class GoogleTokenVerifier implements TokenVerifier
{
    public function __construct(private Config $config, private GoogleKeyProvider $keys, private Clock $clock)
    {
    }

    public function verify(string $token): array
    {
        $parts = explode('.', $token);
        if (count($parts) !== 3) {
            throw new Unauthorized('Invalid Google ID token');
        }
        [$encodedHeader, $encodedPayload, $encodedSignature] = $parts;
        $header = $this->json($encodedHeader);
        $payload = $this->json($encodedPayload);
        if (($header['alg'] ?? '') !== 'RS256' || !is_string($header['kid'] ?? null)) {
            throw new Unauthorized('Invalid Google ID token');
        }
        $signature = $this->decode($encodedSignature);
        try {
            $key = $this->keys->key($header['kid']);
        } catch (\Throwable) {
            throw new Unauthorized('Invalid Google ID token');
        }
        if ($signature === '' || openssl_verify($encodedHeader . '.' . $encodedPayload, $signature, $key, OPENSSL_ALGO_SHA256) !== 1) {
            throw new Unauthorized('Invalid Google ID token');
        }
        $audience = $payload['aud'] ?? null;
        $clientId = (string) $this->config->get('google.client_id', '');
        $audiences = is_array($audience) ? $audience : [$audience];
        if (
            $clientId === '' || !in_array($clientId, $audiences, true)
            || !in_array($payload['iss'] ?? null, ['accounts.google.com', 'https://accounts.google.com'], true)
            || !is_int($payload['exp'] ?? null) || $payload['exp'] <= $this->clock->now()->getTimestamp()
            || !is_string($payload['sub'] ?? null) || $payload['sub'] === ''
            || ($payload['email_verified'] ?? false) !== true
            || !is_string($payload['email'] ?? null) || $payload['email'] === ''
        ) {
            throw new Unauthorized('Invalid Google ID token');
        }
        return [
            'sub' => $payload['sub'],
            'email' => $payload['email'],
            'name' => is_string($payload['name'] ?? null) && $payload['name'] !== '' ? $payload['name'] : $payload['email'],
            'picture' => is_string($payload['picture'] ?? null) ? $payload['picture'] : null,
        ];
    }

    private function json(string $value): array
    {
        $decoded = json_decode($this->decode($value), true);
        if (!is_array($decoded)) {
            throw new Unauthorized('Invalid Google ID token');
        }
        return $decoded;
    }

    private function decode(string $value): string
    {
        $decoded = base64_decode(strtr($value, '-_', '+/') . str_repeat('=', (4 - strlen($value) % 4) % 4), true);
        return is_string($decoded) ? $decoded : '';
    }
}
