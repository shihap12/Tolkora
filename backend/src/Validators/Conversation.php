<?php

declare(strict_types=1);

namespace Tolkora\Validators;

use Tolkora\Exceptions\Validation;

final class Conversation
{
    public static function create(array $body): array
    {
        self::fields($body, ['title','mode']);
        $title = $body['title'] ?? 'New conversation';
        $mode = $body['mode'] ?? 'text';
        if (!is_string($title) || mb_strlen($title) > 200 || !is_string($mode) || !in_array($mode, ['text','voice','mixed'], true)) {
            throw new Validation('Invalid conversation fields');
        }return [$title ?: 'New conversation',$mode];
    }

    public static function update(array $body): array
    {
        self::fields($body, ['title','mode']);
        if (isset($body['title']) && (!is_string($body['title']) || mb_strlen($body['title']) > 200)) {
            throw new Validation('Invalid title');
        }if (isset($body['mode']) && !in_array($body['mode'], ['text','voice','mixed'], true)) {
            throw new Validation('Invalid mode');
        }return [$body['title'] ?? null,$body['mode'] ?? null];
    }

    private static function fields(array $b, array $allowed): void
    {
        foreach ($b as $k => $_) {
            if (!in_array($k, $allowed, true)) {
                    throw new Validation('Unknown field', ['field' => $k]);
            }
        }
    }
}
