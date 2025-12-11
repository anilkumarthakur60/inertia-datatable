<?php

declare(strict_types=1);

namespace Anil\InertiaDataTable\State;

/**
 * One validated sort key.
 */
final readonly class SortKey
{
    /**
     * @param  'asc'|'desc'  $direction
     */
    public function __construct(
        public string $column,
        public string $direction,
    ) {}

    /**
     * @return array{column: string, direction: 'asc'|'desc'}
     */
    public function toArray(): array
    {
        return ['column' => $this->column, 'direction' => $this->direction];
    }
}
