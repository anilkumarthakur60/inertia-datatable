<?php

declare(strict_types=1);

namespace Anil\InertiaDataTable\Filters;

use Anil\InertiaDataTable\Contracts\Filter;
use Anil\InertiaDataTable\Support\ColumnScope;
use Illuminate\Database\Eloquent\Builder;

/**
 * Any of several declared values; matches with IN. Accepts `filters[col][]=a&filters[col][]=b`
 * or a single scalar. Values outside the allow-list are dropped.
 */
final class MultiSelectFilter implements Filter
{
    private readonly Options $options;

    /**
     * @param  array<int|string, string>  $options  value => label
     */
    public function __construct(array $options)
    {
        $this->options = new Options($options);
    }

    public function type(): string
    {
        return 'multi_select';
    }

    /**
     * @return list<string>|null
     */
    public function normalize(mixed $value): ?array
    {
        $candidates = is_array($value) ? $value : [$value];
        $accepted = [];

        foreach (array_slice($candidates, 0, $this->options->count()) as $candidate) {
            if (is_scalar($candidate) && $this->options->has((string) $candidate)) {
                $accepted[(string) $candidate] = (string) $candidate;
            }
        }

        return $accepted === [] ? null : array_values($accepted);
    }

    public function apply(Builder $query, string $column, string|array $value): void
    {
        $values = (array) $value;

        ColumnScope::apply($query, $column, static fn (Builder $q, string $attribute) => $q->whereIn($attribute, $values));
    }

    public function toArray(): array
    {
        return ['type' => $this->type(), 'options' => $this->options->toArray()];
    }
}
