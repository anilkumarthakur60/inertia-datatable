<?php

declare(strict_types=1);

namespace Anil\InertiaDataTable\Contracts;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

/**
 * A server-side filter strategy bound to one declared column.
 *
 * Implementations must be stateless between requests: `normalize()` is the only
 * place untrusted input is read, and `apply()` only ever receives its output.
 */
interface Filter
{
    /** Stable identifier adapters use to pick a control, e.g. "select" or "date_range". */
    public function type(): string;

    /**
     * Validate and normalize an untrusted request value.
     *
     * @return string|list<string>|array<string, string>|null Null drops the filter.
     */
    public function normalize(mixed $value): string|array|null;

    /**
     * Constrain the query. `$column` is a validated column path declared by the consumer
     * ("status" or "team.name"); `$value` is the output of `normalize()`.
     *
     * @param  Builder<Model>  $query
     * @param  string|list<string>|array<string, string>  $value
     */
    public function apply(Builder $query, string $column, string|array $value): void;

    /**
     * Serializable description sent to adapters. Must include "type".
     *
     * @return array<string, mixed>
     */
    public function toArray(): array;
}
