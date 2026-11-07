<?php

declare(strict_types=1);

namespace Tolkora\Repositories;

interface UserStore
{
    public function createOrGet(array $identity): array;
}
