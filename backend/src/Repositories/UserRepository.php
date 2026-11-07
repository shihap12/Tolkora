<?php

declare(strict_types=1);

namespace Tolkora\Repositories;

interface UserRepository
{
    public function createOrGet(array $identity): array;
}
