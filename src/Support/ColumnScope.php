<?php

declare(strict_types=1);

namespace Anil\InertiaDataTable\Support;

use Closure;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

/**
 * Runs a constraint against a column, routing dotted paths through whereHas().
 *
 * @internal
 */
final class ColumnScope
{
    /**
     * @param  Builder<Model>  $query
     * @param  Closure(Builder<Model>, string): mixed  $constraint  receives the builder and the attribute name
     */
    public static function apply(Builder $query, string $column, Closure $constraint): void
    {
        $relation = ColumnPath::relation($column);

        if ($relation === null) {
            $constraint($query, $column);

            return;
        }

        $leaf = ColumnPath::leaf($column);
        $query->whereHas($relation, static fn (Builder $related) => $constraint($related, $leaf));
    }
}
