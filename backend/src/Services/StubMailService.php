<?php

declare(strict_types=1);

namespace Tolkora\Services;

/**
 * Deliberately does not send anything. This is useful for local and test
 * deployments where even the log driver is not wanted.
 */
final class StubMailService implements MailService
{
    public function send(string $recipient, string $subject, string $body): void
    {
    }
}
