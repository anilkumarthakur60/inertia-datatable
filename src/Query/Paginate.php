<?php

declare(strict_types=1);

namespace Anil\InertiaDataTable\Query;

use Anil\InertiaDataTable\State\QueryKeys;
use Anil\InertiaDataTable\State\TableState;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

/**
 * Runs the final paginated query in one of three modes and reports uniform metadata.
 * Out-of-range pages never error: length mode clamps to the last page, simple mode falls
 * back to page 1, and an undecodable cursor starts from the beginning.
 *
 * @internal
 */
final class Paginate
{
    public function __construct(
        private readonly string $mode,
        private readonly QueryKeys $keys,
    ) {}

    /**
     * @param  Builder<Model>  $query
     * @return array{items: list<Model>, meta: array<string, mixed>, state: TableState}
     */
    public function run(Builder $query, TableState $state, string $path): array
    {
        return match ($this->mode) {
            'simple' => $this->simple($query, $state, $path),
            'cursor' => $this->cursor($query, $state, $path),
            default => $this->length($query, $state, $path),
        };
    }

    /**
     * @param  Builder<Model>  $query
     * @return array{items: list<Model>, meta: array<string, mixed>, state: TableState}
     */
    private function length(Builder $query, TableState $state, string $path): array
    {
        $paginator = (clone $query)->paginate($state->perPage, ['*'], $this->keys->page, $state->page);

        if ($state->page > $paginator->lastPage()) {
            $state = $state->withPage($paginator->lastPage());
            $paginator = (clone $query)->paginate($state->perPage, ['*'], $this->keys->page, $state->page);
        }

        return [
            'items' => array_values($paginator->items()),
            'meta' => [
                'mode' => 'length',
                'current_page' => $paginator->currentPage(),
                'from' => $paginator->firstItem(),
                'last_page' => $paginator->lastPage(),
                'path' => $path,
                'per_page' => $paginator->perPage(),
                'to' => $paginator->lastItem(),
                'total' => $paginator->total(),
                'has_more' => $paginator->hasMorePages(),
            ],
            'state' => $state,
        ];
    }

    /**
     * @param  Builder<Model>  $query
     * @return array{items: list<Model>, meta: array<string, mixed>, state: TableState}
     */
    private function simple(Builder $query, TableState $state, string $path): array
    {
        $paginator = (clone $query)->simplePaginate($state->perPage, ['*'], $this->keys->page, $state->page);

        if ($state->page > 1 && $paginator->isEmpty()) {
            $state = $state->withPage(1);
            $paginator = (clone $query)->simplePaginate($state->perPage, ['*'], $this->keys->page, 1);
        }

        return [
            'items' => array_values($paginator->items()),
            'meta' => [
                'mode' => 'simple',
                'current_page' => $paginator->currentPage(),
                'from' => $paginator->firstItem(),
                'last_page' => null,
                'path' => $path,
                'per_page' => $paginator->perPage(),
                'to' => $paginator->lastItem(),
                'total' => null,
                'has_more' => $paginator->hasMorePages(),
            ],
            'state' => $state,
        ];
    }

    /**
     * @param  Builder<Model>  $query
     * @return array{items: list<Model>, meta: array<string, mixed>, state: TableState}
     */
    private function cursor(Builder $query, TableState $state, string $path): array
    {
        $paginator = (clone $query)->cursorPaginate(
            $state->perPage,
            ['*'],
            $this->keys->cursor,
            $state->cursor === '' ? null : $state->cursor,
        );

        return [
            'items' => array_values($paginator->items()),
            'meta' => [
                'mode' => 'cursor',
                'current_page' => null,
                'from' => null,
                'last_page' => null,
                'path' => $path,
                'per_page' => $paginator->perPage(),
                'to' => null,
                'total' => null,
                'has_more' => $paginator->hasMorePages(),
                'next_cursor' => $paginator->nextCursor()?->encode(),
                'prev_cursor' => $paginator->previousCursor()?->encode(),
            ],
            'state' => $state,
        ];
    }
}
