<?php

declare(strict_types=1);

namespace Anil\InertiaDataTable\State;

/**
 * Validated default sort and filters, applied when the request does not carry that key at all.
 */
final readonly class StateDefaults
{
    /**
     * @param  list<SortKey>  $sorts
     * @param  array<string, string|list<string>|array<string, string>>  $filters
     */
    public function __construct(
        public array $sorts,
        public array $filters,
        public int $perPage,
    ) {}

    /**
     * @return array{sorts: list<array{column: string, direction: 'asc'|'desc'}>, filters: array<string, string|list<string>|array<string, string>>, per_page: int}
     */
    public function toArray(): array
    {
        return [
            'sorts' => array_map(static fn (SortKey $key): array => $key->toArray(), $this->sorts),
            'filters' => $this->filters,
            'per_page' => $this->perPage,
        ];
    }
}
