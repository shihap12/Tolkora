<?php

declare(strict_types=1);

namespace Tolkora\Core;

use ReflectionClass;
use ReflectionNamedType;

final class Container
{
    private array $bindings = [];

    public function set(string $id, mixed $value): void
    {
        $this->bindings[$id] = $value;
    }

    public function get(string $id): mixed
    {
        if (array_key_exists($id, $this->bindings)) {
            $binding = $this->bindings[$id];
            return is_callable($binding) ? $binding($this) : $binding;
        }

        $reflection = new ReflectionClass($id);
        $constructor = $reflection->getConstructor();
        if ($constructor === null) {
            return $reflection->newInstance();
        }

        $arguments = [];
        foreach ($constructor->getParameters() as $parameter) {
            $type = $parameter->getType();
            if ($parameter->isDefaultValueAvailable()) {
                $arguments[] = $parameter->getDefaultValue();
                continue;
            }
            if (!$type instanceof ReflectionNamedType || $type->isBuiltin()) {
                throw new \RuntimeException('Unresolvable dependency');
            }
            $arguments[] = $this->get($type->getName());
        }

        return $reflection->newInstanceArgs($arguments);
    }
}
