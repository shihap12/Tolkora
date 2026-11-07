<?php

declare(strict_types=1);

namespace Tolkora\Services;

interface MailService
{
    public function send(string $recipient, string $subject, string $body): void;
}
