<?php

declare(strict_types=1);

namespace Anil\InertiaDataTable\Query;

use Anil\InertiaDataTable\Column;
use Anil\InertiaDataTable\Support\ColumnPath;
use Closure;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

/**
 * Eager-loads relationships required by declared columns (dotted paths and `Column::with()`),
 * each exactly once, to avoid N+1 queries. An explicit constraint closure wins over a bare load.
 *
 * @internal
 */
final class RelationLoader
{
    /**
     * @param  list<Column>  $columns
     */
    public function __construct(private readonly array $columns) {}

    /**
     * @param  Builder<Model>  $query
     */
    public function apply(Builder $query): void
    {
        /** @var array<string, Closure|null> $relations */
        $relations = [];

        foreach ($this->columns as $column) {
            $relation = ColumnPath::relation($column->name());

            if ($relation !== null) {
                $relations[$relation] ??= null;
            }

            foreach ($column->relations() as $name => $constraint) {
                $relations[$name] = $constraint ?? ($relations[$name] ?? null);
            }
        }

        $with = [];

        foreach ($relations as $name => $constraint) {
            if ($constraint === null) {
                $with[] = $name;
            } else {
                $with[$name] = $constraint;
            }
        }

        if ($with !== []) {
            $query->with($with);
        }
    }
}
