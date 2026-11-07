<?php

declare(strict_types=1);

namespace Tolkora\Services;

use Tolkora\Core\Logger;

final class LogMailService implements MailService
{
    public function __construct(private Logger $logger)
    {
    }

    public function send(string $recipient, string $subject, string $body): void
    {
        $this->logger->info('mail_sent', [
            'recipient' => $recipient,
            'subject' => $subject,
            'body_length' => strlen($body),
            'driver' => 'log',
        ]);
    }
}
