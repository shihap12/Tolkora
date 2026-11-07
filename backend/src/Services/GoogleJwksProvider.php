<?php

declare(strict_types=1);

namespace Tolkora\Services;

use RuntimeException;

final class GoogleJwksProvider implements GoogleKeyProvider
{
    private ?array $keys = null;

    public function __construct(private string $url = 'https://www.googleapis.com/oauth2/v3/certs')
    {
    }

    public function key(string $kid): string
    {
        if ($this->keys === null) {
            $json = @file_get_contents($this->url, false, stream_context_create([
                'http' => ['timeout' => 5, 'ignore_errors' => true],
            ]));
            $decoded = is_string($json) ? json_decode($json, true) : null;
            if (!is_array($decoded) || !is_array($decoded['keys'] ?? null)) {
                throw new RuntimeException('Google public keys unavailable');
            }
            $this->keys = $decoded['keys'];
        }

        foreach ($this->keys as $key) {
            if (($key['kid'] ?? '') !== $kid || ($key['kty'] ?? '') !== 'RSA') {
                continue;
            }
            $modulus = $this->decode((string) ($key['n'] ?? ''));
            $exponent = $this->decode((string) ($key['e'] ?? ''));
            if ($modulus === '' || $exponent === '') {
                break;
            }
            return $this->pem($modulus, $exponent);
        }
        throw new RuntimeException('Unknown Google signing key');
    }

    private function decode(string $value): string
    {
        $decoded = base64_decode(strtr($value, '-_', '+/') . str_repeat('=', (4 - strlen($value) % 4) % 4), true);
        return is_string($decoded) ? $decoded : '';
    }

    private function pem(string $modulus, string $exponent): string
    {
        $rsa = $this->derSequence($this->derInteger($modulus) . $this->derInteger($exponent));
        $bitString = "\x00" . $rsa;
        $algorithm = $this->derSequence("\x06\x09\x2a\x86\x48\x86\xf7\x0d\x01\x01\x01\x05\x00");
        return "-----BEGIN PUBLIC KEY-----\n"
            . chunk_split(base64_encode($this->derSequence($algorithm . $this->der(3, $bitString))), 64, "\n")
            . "-----END PUBLIC KEY-----\n";
    }

    private function derInteger(string $value): string
    {
        if (ord($value[0]) > 127) {
            $value = "\x00" . $value;
        }
        return $this->der(2, $value);
    }

    private function derSequence(string $value): string
    {
        return $this->der(48, $value);
    }

    private function der(int $tag, string $value): string
    {
        $length = strlen($value);
        $encodedLength = $length < 128 ? chr($length) : chr(128 | strlen(ltrim(pack('N', $length), "\0"))) . ltrim(pack('N', $length), "\0");
        return chr($tag) . $encodedLength . $value;
    }
}
