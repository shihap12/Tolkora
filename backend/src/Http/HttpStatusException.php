<?php

declare(strict_types=1);

namespace Tolkora\Http;

/** An HTTP call to an outside service failed. Status 0 means the request never got an HTTP answer (timeout, DNS ...). */
final class HttpStatusException extends \RuntimeException
{
    public readonly string $body;

    public function __construct(public readonly int $status, string $body = '', string $message = '')
    {
        $this->body = substr($body, 0, 1500);
        parent::__construct($message !== '' ? $message : 'HTTP ' . $status);
    }
}
