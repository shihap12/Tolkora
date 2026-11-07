<?php

declare(strict_types=1);

namespace Tolkora\Services;

interface TokenVerifier
{
    /** @return array{sub: string, email: string, name: string, picture: ?string} */
    public function verify(string $token): array;
}
