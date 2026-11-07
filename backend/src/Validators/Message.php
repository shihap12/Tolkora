<?php

declare(strict_types=1);

namespace Tolkora\Validators;

use Tolkora\Exceptions\Validation;

final class Message
{
    public static function create(array $b, int $max = 2000): array
    {
        foreach ($b as $k => $_) {
            if (!in_array($k, ['role','source','content'], true)) {
                throw new Validation('Unknown field', ['field' => $k]);
            }
        }$role = $b['role'] ?? 'user';
        $source = $b['source'] ?? 'text';
        $content = $b['content'] ?? null;
        if (!in_array($role, ['user','assistant'], true) || !in_array($source, ['text','voice'], true) || !is_string($content) || $content === '' || mb_strlen($content) > $max) {
            throw new Validation('Invalid message');
        }return [$role,$source,$content];
    }
}
