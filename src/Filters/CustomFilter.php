<?php

declare(strict_types=1);

namespace Anil\InertiaDataTable\Filters;

use Anil\InertiaDataTable\Contracts\Filter;
use Closure;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

/**
 * Opt-in custom query logic over a declared allow-list of choices. The callback only ever
 * receives a value that exists in the options, so request input cannot reach it unvalidated.
 */
final class CustomFilter implements Filter
{
    private readonly Options $options;

    /**
     * @param  array<int|string, string>  $options  value => label
     * @param  Closure(Builder<Model>, string, string): void  $callback  ($query, $value, $column)
     */
    public function __construct(array $options, private readonly Closure $callback)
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
        ($this->callback)($query, (string) $value, $column);
    }

    public function toArray(): array
    {
        return ['type' => $this->type(), 'options' => $this->options->toArray()];
    }
}
