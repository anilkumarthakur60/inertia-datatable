<?php

declare(strict_types=1);

namespace Anil\InertiaDataTable\Query;

use Anil\InertiaDataTable\Column;
use Anil\InertiaDataTable\State\SortKey;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

/**
 * Applies allow-listed sort keys plus a primary-key tie-breaker for stable pagination.
 * Custom sorts run the consumer's callback with a validated direction only.
 *
 * @internal
 */
final class SortApplier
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
     * @param  list<SortKey>  $sorts
     */
    public function apply(Builder $query, array $sorts): void
    {
        $model = $query->getModel();
        $keys = [$model->getKeyName(), $model->getQualifiedKeyName()];

        if ($sorts !== []) {
            $query->reorder();
            $hasKey = false;

            foreach ($sorts as $sort) {
                $custom = $this->columns[$sort->column]?->sortStrategy();

                if ($custom !== null) {
                    $custom($query, $sort->direction);

                    continue;
                }

                $hasKey = $hasKey || in_array($sort->column, $keys, true);
                $query->orderBy($model->qualifyColumn($sort->column), $sort->direction);
            }

            if (! $hasKey) {
                $query->orderBy($model->getQualifiedKeyName());
            }

            return;
        }

        if (! empty($query->getQuery()->groups)) {
            return;
        }

        foreach ($query->getQuery()->orders ?? [] as $order) {
            if (in_array($order['column'] ?? null, $keys, true)) {
                return;
            }
        }

        $query->orderBy($model->getQualifiedKeyName());
    }
}
