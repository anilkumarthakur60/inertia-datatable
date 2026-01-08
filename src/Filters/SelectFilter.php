<?php

declare(strict_types=1);

namespace Anil\InertiaDataTable\Filters;

use Anil\InertiaDataTable\Contracts\Filter;
use Anil\InertiaDataTable\Support\ColumnScope;
use Illuminate\Database\Eloquent\Builder;

/**
 * Single choice from a declared set; matches with equality.
 */
final class SelectFilter implements Filter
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
        return 'select';
    }

    public function normalize(mixed $value): ?string
    {
        if (! is_scalar($value) || (string) $value === '') {
            return null;
        }

        return $this->options->has((string) $value) ? (string) $value : null;
    }

    public function apply(Builder $query, string $column, string|array $value): void
    {
        ColumnScope::apply($query, $column, static fn (Builder $q, string $attribute) => $q->where($attribute, (string) $value));
    }

    public function toArray(): array
    {
        return ['type' => $this->type(), 'options' => $this->options->toArray()];
    }
}
