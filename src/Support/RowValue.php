<?php

declare(strict_types=1);

namespace Anil\InertiaDataTable\Support;

use Illuminate\Support\Arr;
use Illuminate\Support\Str;

/**
 * Reads a column's value from a serialized row, accepting the snake_case spelling that
 * Eloquent uses for relation keys.
 *
 * @internal
 */
final class RowValue
{
    /**
     * @param  array<string, mixed>  $row
     */
    public static function get(array $row, string $path): mixed
    {
        if (Arr::has($row, $path)) {
            return Arr::get($row, $path);
        }

        $snake = implode('.', array_map(static fn (string $segment): string => Str::snake($segment), explode('.', $path)));

        return Arr::get($row, $snake);
    }
}
