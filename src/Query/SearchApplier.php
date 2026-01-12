<?php

declare(strict_types=1);

namespace Anil\InertiaDataTable\Query;

use Anil\InertiaDataTable\Column;
use Anil\InertiaDataTable\Support\ColumnPath;
use Anil\InertiaDataTable\Support\ColumnScope;
use Anil\InertiaDataTable\Support\Like;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

/**
 * Applies global search across declared searchable columns using bound, escaped LIKE patterns.
 *
 * @internal
 */
final class SearchApplier
{
    /**
     * @param  list<Column>  $columns
     */
    public function __construct(private readonly array $columns) {}

    /**
     * @param  Builder<Model>  $query
     */
    public function apply(Builder $query, string $search): void
    {
        if ($search === '') {
            return;
        }

        $columns = array_values(array_filter(
            $this->columns,
            static fn (Column $column): bool => $column->isSearchable(),
        ));

        if ($columns === []) {
            return;
        }

        $pattern = Like::contains($search);

        $query->where(function (Builder $nested) use ($columns, $pattern): void {
            foreach ($columns as $index => $column) {
                $relation = ColumnPath::relation($column->name());

                if ($relation !== null) {
                    $leaf = ColumnPath::leaf($column->name());
                    $method = $index === 0 ? 'whereHas' : 'orWhereHas';
                    $nested->{$method}($relation, static function (Builder $related) use ($leaf, $pattern): void {
                        Like::where($related, $leaf, $pattern);
                    });

                    continue;
                }

                Like::where($nested, $column->name(), $pattern, $index === 0 ? 'and' : 'or');
            }
        });
    }

    /**
     * Per-column search: every entry must match (AND). Only columns that opted in reach here.
     *
     * @param  Builder<Model>  $query
     * @param  array<string, string>  $columnSearch
     */
    public function applyColumns(Builder $query, array $columnSearch): void
    {
        foreach ($columnSearch as $name => $text) {
            $pattern = Like::contains($text);

            ColumnScope::apply($query, $name, static fn (Builder $q, string $attribute) => Like::where($q, $attribute, $pattern));
        }
    }
}
