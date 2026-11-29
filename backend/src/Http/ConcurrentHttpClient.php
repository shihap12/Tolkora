<?php

declare(strict_types=1);

namespace Tolkora\Http;

interface ConcurrentHttpClient
{
    /**
     * Send several JSON POST requests at the same time and wait for all of them.
     *
     * @param  list<array{url:string,headers:array,body:array}> $requests
     * @return list<array|\Throwable> one entry per request, in order: the decoded JSON, or the failure
     */
    public function postJsonMany(array $requests): array;
}
