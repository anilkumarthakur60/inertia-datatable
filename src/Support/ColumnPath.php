<?php

declare(strict_types=1);

namespace Anil\InertiaDataTable\Support;

/**
 * Validates and splits dotted column paths such as "team.name".
 *
 * @internal
 */
final class ColumnPath
{
    public static function isSafe(string $name): bool
    {
        if ($name === '') {
            return false;
        }

        foreach (explode('.', $name) as $segment) {
            if (! preg_match('/^[A-Za-z_][A-Za-z0-9_]*$/D', $segment)) {
                return false;
            }
        }

        return true;
    }

    public static function isRelation(string $name): bool
    {
        return str_contains($name, '.');
    }

    /** The relation path before the final segment, or null for a plain column. */
    public static function relation(string $name): ?string
    {
        $position = strrpos($name, '.');

        return $position === false ? null : substr($name, 0, $position);
    }

    /** The attribute name after the final dot. */
    public static function leaf(string $name): string
    {
        $position = strrpos($name, '.');

        return $position === false ? $name : substr($name, $position + 1);
    }
}
