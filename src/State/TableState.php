<?php

declare(strict_types=1);

namespace Anil\InertiaDataTable\State;

/**
 * Validated, normalized table state derived from an untrusted request.
 */
final readonly class TableState
{
    /**
     * @param  'asc'|'desc'  $direction  direction of the first sort key (or the requested `dir` when unsorted)
     * @param  array<string, string|list<string>|array<string, string>>  $filters
     * @param  list<SortKey>  $sorts
     * @param  array<string, string>  $columnSearch
     * @param  string  $cursor  opaque keyset cursor (cursor pagination only)
     */
    public function __construct(
        public string $search,
        public string $sort,
        public string $direction,
        public int $perPage,
        public int $page,
        public array $filters,
        public array $sorts = [],
        public array $columnSearch = [],
        public string $cursor = '',
    ) {}

    public function withPage(int $page): self
    {
        return new self(
            $this->search,
            $this->sort,
            $this->direction,
            $this->perPage,
            $page,
            $this->filters,
            $this->sorts,
            $this->columnSearch,
            $this->cursor,
        );
    }

    /**
     * @return array{
     *   search: string,
     *   sort: string,
     *   direction: 'asc'|'desc',
     *   per_page: int,
     *   page: int,
     *   filters: array<string, string|list<string>|array<string, string>>,
     *   sorts: list<array{column: string, direction: 'asc'|'desc'}>,
     *   column_search: array<string, string>,
     *   cursor: string
     * }
     */
    public function toArray(): array
    {
        return [
            'search' => $this->search,
            'sort' => $this->sort,
            'direction' => $this->direction,
            'per_page' => $this->perPage,
            'page' => $this->page,
            'filters' => $this->filters,
            'sorts' => array_map(static fn (SortKey $key): array => $key->toArray(), $this->sorts),
            'column_search' => $this->columnSearch,
            'cursor' => $this->cursor,
        ];
    }
}
