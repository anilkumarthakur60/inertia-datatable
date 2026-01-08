<?php

declare(strict_types=1);

namespace Anil\InertiaDataTable\Filters;

use Anil\InertiaDataTable\Contracts\Filter;
use Anil\InertiaDataTable\Support\ColumnScope;
use DateTimeImmutable;
use Illuminate\Database\Eloquent\Builder;

/**
 * Inclusive date range. Request shape: `filters[col][from]=2026-01-01&filters[col][to]=2026-01-31`.
 * Either bound may be omitted; dates must be strict Y-m-d. Reversed bounds are swapped.
 */
final class DateRangeFilter implements Filter
{
    public function type(): string
    {
        return 'date_range';
    }

    /**
     * @return array{from?: string, to?: string}|null
     */
    public function normalize(mixed $value): ?array
    {
        if (! is_array($value)) {
            return null;
        }

        $range = [];

        foreach (['from', 'to'] as $bound) {
            $date = $value[$bound] ?? null;

            if (is_string($date) && self::isDate($date)) {
                $range[$bound] = $date;
            }
        }

        if (isset($range['from'], $range['to']) && $range['from'] > $range['to']) {
            $range = ['from' => $range['to'], 'to' => $range['from']];
        }

        return $range === [] ? null : $range;
    }

    public function apply(Builder $query, string $column, string|array $value): void
    {
        $range = (array) $value;

        ColumnScope::apply($query, $column, static function (Builder $q, string $attribute) use ($range): void {
            if (isset($range['from'])) {
                $q->whereDate($attribute, '>=', $range['from']);
            }

            if (isset($range['to'])) {
                $q->whereDate($attribute, '<=', $range['to']);
            }
        });
    }

    public function toArray(): array
    {
        return ['type' => $this->type()];
    }

    private static function isDate(string $value): bool
    {
        $date = DateTimeImmutable::createFromFormat('!Y-m-d', $value);

        return $date !== false && $date->format('Y-m-d') === $value;
    }
}
