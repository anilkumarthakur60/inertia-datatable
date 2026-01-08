<?php

declare(strict_types=1);

namespace Anil\InertiaDataTable\Filters;

use Anil\InertiaDataTable\Contracts\Filter;
use Anil\InertiaDataTable\Support\ColumnScope;
use Anil\InertiaDataTable\Support\Translate;
use Illuminate\Database\Eloquent\Builder;

/**
 * Yes/no filter. State value is "1" or "0"; accepts 1/0, true/false, yes/no, on/off.
 */
final class BooleanFilter implements Filter
{
    public function __construct(
        private readonly string $trueLabel = 'Yes',
        private readonly string $falseLabel = 'No',
    ) {}

    public function type(): string
    {
        return 'boolean';
    }

    public function normalize(mixed $value): ?string
    {
        if (! is_scalar($value)) {
            return null;
        }

        $parsed = filter_var($value, FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);

        return $parsed === null ? null : ($parsed ? '1' : '0');
    }

    public function apply(Builder $query, string $column, string|array $value): void
    {
        $flag = $value === '1';

        ColumnScope::apply($query, $column, static fn (Builder $q, string $attribute) => $q->where($attribute, $flag));
    }

    public function toArray(): array
    {
        return [
            'type' => $this->type(),
            'options' => [
                ['value' => '1', 'label' => Translate::text($this->trueLabel)],
                ['value' => '0', 'label' => Translate::text($this->falseLabel)],
            ],
        ];
    }
}
