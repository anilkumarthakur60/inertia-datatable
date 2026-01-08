<?php

declare(strict_types=1);

namespace Anil\InertiaDataTable\Query;

use Anil\InertiaDataTable\Column;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

/**
 * Applies already-normalized filter values through each column's filter strategy.
 *
 * @internal
 */
final class FilterApplier
{
    /** @var array<string, Column> */
    private array $columns = [];

    /**
     * @param  list<Column>  $columns
     */
    public function __construct(array $columns)
    {
        foreach ($columns as $column) {
            $this->columns[$column->name()] = $column;
        }
    }

    /**
     * @param  Builder<Model>  $query
     * @param  array<string, string|list<string>|array<string, string>>  $filters
     */
    public function apply(Builder $query, array $filters): void
    {
        foreach ($filters as $name => $value) {
            $this->columns[$name]?->filterStrategy()?->apply($query, $name, $value);
        }
    }
}
