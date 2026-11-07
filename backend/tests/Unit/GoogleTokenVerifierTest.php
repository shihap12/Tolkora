<?php

declare(strict_types=1);

namespace Tolkora\Tests\Unit;

use PHPUnit\Framework\TestCase;
use Tolkora\Core\Clock;
use Tolkora\Core\Config;
use Tolkora\Exceptions\Unauthorized;
use Tolkora\Services\GoogleKeyProvider;
use Tolkora\Services\GoogleTokenVerifier;

final class GoogleTokenVerifierTest extends TestCase
{
    private string $privateKey = '';
    private string $publicKey = '';

    protected function setUp(): void
    {
        $pair = openssl_pkey_new(['private_key_type' => OPENSSL_KEYTYPE_RSA, 'private_key_bits' => 2048]);
        if ($pair === false) {
            self::markTestSkipped('OpenSSL cannot generate a test key in this PHP environment');
        }
        if (!openssl_pkey_export($pair, $this->privateKey)) {
            self::markTestSkipped('OpenSSL cannot export a test key in this PHP environment');
        }
        $details = openssl_pkey_get_details($pair);
        if (!is_array($details) || !is_string($details['key'] ?? null)) {
            self::markTestSkipped('OpenSSL cannot read a test key in this PHP environment');
        }
        $this->publicKey = $details['key'];
    }

    public function testValidTokenIsAccepted(): void
    {
        $claims = $this->claims();
        $result = $this->verifier()->verify($this->token($claims));
        self::assertSame('google-sub-1', $result['sub']);
    }

    /** @dataProvider invalidClaims */
    public function testInvalidClaimsAreRejected(array $changes): void
    {
        $this->expectException(Unauthorized::class);
        $this->verifier()->verify($this->token(array_merge($this->claims(), $changes)));
    }

    public static function invalidClaims(): iterable
    {
        yield 'expired' => [['exp' => 1]];
        yield 'wrong audience' => [['aud' => 'other-client']];
        yield 'wrong issuer' => [['iss' => 'https://evil.example']];
        yield 'unverified email' => [['email_verified' => false]];
    }

    public function testForgedSignatureIsRejected(): void
    {
        $token = $this->token($this->claims());
        $parts = explode('.', $token);
        $parts[2] = $this->base64url('forged');
        $this->expectException(Unauthorized::class);
        $this->verifier()->verify(implode('.', $parts));
    }

    private function verifier(): GoogleTokenVerifier
    {
        $publicKey = $this->publicKey;
        return new GoogleTokenVerifier(
            new Config(['google' => ['client_id' => 'client-1']]),
            new class ($publicKey) implements GoogleKeyProvider {
                public function __construct(private string $key)
                {
                }
                public function key(string $kid): string
                {
                    return $this->key;
                }
            },
            new Clock()
        );
    }

    private function claims(): array
    {
        return [
            'iss' => 'https://accounts.google.com',
            'aud' => 'client-1',
            'exp' => time() + 300,
            'sub' => 'google-sub-1',
            'email' => 'student@example.com',
            'email_verified' => true,
            'name' => 'Student',
        ];
    }

    private function token(array $claims): string
    {
        $header = $this->base64url(json_encode(['alg' => 'RS256', 'kid' => 'test-key'], JSON_THROW_ON_ERROR));
        $payload = $this->base64url(json_encode($claims, JSON_THROW_ON_ERROR));
        openssl_sign($header . '.' . $payload, $signature, $this->privateKey, OPENSSL_ALGO_SHA256);
        return $header . '.' . $payload . '.' . $this->base64url($signature);
    }

    private function base64url(string $value): string
    {
        return rtrim(strtr(base64_encode($value), '+/', '-_'), '=');
    }
}
