<?php

declare(strict_types=1);

namespace Tolkora\Core;

final class Config
{
    public function __construct(private array $values)
    {
    }

    public function get(string $key, mixed $default = null): mixed
    {
        $v = $this->values;
        foreach (explode('.', $key) as $p) {
            if (!is_array($v) || !array_key_exists($p, $v)) {
                return $default;
            } $v = $v[$p];
        }

            return $v;
    }
}
