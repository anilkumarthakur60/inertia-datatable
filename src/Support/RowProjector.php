<?php

declare(strict_types=1);

namespace Anil\InertiaDataTable\Support;

use Anil\InertiaDataTable\Column;
use Illuminate\Support\Arr;
use Illuminate\Support\Str;

/**
 * Narrows an already-serialized row to the declared columns (plus the primary key).
 * Works on the output of Model::toArray(), so hidden attributes can never be added back.
 *
 * @internal
 */
final class RowProjector
{
    /**
     * @param  array<string, mixed>  $full
     * @param  list<Column>  $columns
     * @param  list<string>  $alwaysInclude
     * @return array<string, mixed>
     */
    public static function project(array $full, array $columns, string $keyName, array $alwaysInclude = []): array
    {
        $row = [];

        foreach ([$keyName, ...$alwaysInclude] as $key) {
            if (array_key_exists($key, $full)) {
                $row[$key] = $full[$key];
            }
        }

        foreach ($columns as $column) {
            if ($column->isComputed()) {
                continue;
            }

            // Relations serialize with snake_case keys; accept both spellings of the path.
            $snake = implode('.', array_map(static fn (string $segment): string => Str::snake($segment), explode('.', $column->name())));

            foreach ([$column->name(), $snake] as $path) {
                if (Arr::has($full, $path)) {
                    Arr::set($row, $path, Arr::get($full, $path));

                    break;
                }
            }
        }

        return $row;
    }
}
