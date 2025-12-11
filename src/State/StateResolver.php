<?php

declare(strict_types=1);

namespace Anil\InertiaDataTable\State;

use Anil\InertiaDataTable\Column;
use Illuminate\Http\Request;
use InvalidArgumentException;

/**
 * Turns untrusted query-string input into a TableState allowed by the declared columns.
 *
 * Defaults (sort, filters) apply per key: when the request does not carry the key at all.
 * A key that is present but empty ("sort=") means "none".
 *
 * @internal
 */
final class StateResolver
{
    private const MAX_CURSOR_LENGTH = 1000;

    /** @var array<string, Column> */
    private array $columns = [];

    private ?StateDefaults $defaults = null;

    /**
     * @param  list<Column>  $columns
     * @param  list<int>  $perPageOptions
     * @param  array<string, mixed>  $defaultFilters
     */
    public function __construct(
        array $columns,
        private readonly QueryKeys $keys,
        private readonly array $perPageOptions,
        private readonly int $defaultPerPage,
        private readonly int $maxSearchLength,
        private readonly int $maxFilters,
        private readonly int $maxSorts,
        private readonly string $defaultSort = '',
        private readonly array $defaultFilters = [],
    ) {
        foreach ($columns as $column) {
            $this->columns[$column->name()] = $column;
        }
    }

    /**
     * Validate the table's declared defaults. Misconfiguration throws.
     */
    public function defaults(): StateDefaults
    {
        if ($this->defaults !== null) {
            return $this->defaults;
        }

        $sorts = [];

        if ($this->defaultSort !== '') {
            $sorts = $this->sorts($this->defaultSort, 'asc');
            $declared = count(array_filter(explode(',', $this->defaultSort), static fn (string $t): bool => trim($t) !== ''));

            if (count($sorts) !== min($declared, $this->maxSorts)) {
                throw new InvalidArgumentException("The default sort [{$this->defaultSort}] references a column that is not sortable, is duplicated, or exceeds maxSorts().");
            }
        }

        $filters = [];

        foreach ($this->defaultFilters as $name => $value) {
            $normalized = ($this->columns[(string) $name] ?? null)?->filterStrategy()?->normalize($value);

            if ($normalized === null) {
                throw new InvalidArgumentException("The default filter for [{$name}] is not valid for that column's filter.");
            }

            $filters[(string) $name] = $normalized;
        }

        return $this->defaults = new StateDefaults($sorts, $filters, $this->defaultPerPage);
    }

    public function resolve(Request $request): TableState
    {
        $input = $request->query();
        $defaults = $this->defaults();

        $search = $this->text($input[$this->keys->search] ?? '');
        $requestedDirection = ($input[$this->keys->direction] ?? null) === 'desc' ? 'desc' : 'asc';

        $sorts = array_key_exists($this->keys->sort, $input)
            ? $this->sorts($input[$this->keys->sort], $requestedDirection)
            : $defaults->sorts;

        $perPage = filter_var($input[$this->keys->perPage] ?? $this->defaultPerPage, FILTER_VALIDATE_INT);
        $perPage = is_int($perPage) && in_array($perPage, $this->perPageOptions, true)
            ? $perPage
            : $this->defaultPerPage;

        $page = filter_var($input[$this->keys->page] ?? 1, FILTER_VALIDATE_INT);
        $page = is_int($page) && $page > 0 ? $page : 1;

        $filters = array_key_exists($this->keys->filters, $input)
            ? $this->filters($input[$this->keys->filters])
            : $defaults->filters;

        $cursor = $input[$this->keys->cursor] ?? '';
        $cursor = is_string($cursor) && strlen($cursor) <= self::MAX_CURSOR_LENGTH ? $cursor : '';

        return new TableState(
            search: $search,
            sort: $sorts[0]->column ?? '',
            direction: $sorts[0]->direction ?? $requestedDirection,
            perPage: $perPage,
            page: $page,
            filters: $filters,
            sorts: $sorts,
            columnSearch: $this->columnSearch($input[$this->keys->columnSearch] ?? []),
            cursor: $cursor,
        );
    }

    private function text(mixed $value): string
    {
        return is_string($value) ? mb_substr(trim($value), 0, $this->maxSearchLength) : '';
    }

    /**
     * Accepts `sort=name` (+ `dir`) or `sort=name,-email` where a leading "-" means descending.
     *
     * @param  'asc'|'desc'  $requestedDirection
     * @return list<SortKey>
     */
    private function sorts(mixed $input, string $requestedDirection): array
    {
        if (! is_string($input) || $input === '') {
            return [];
        }

        $tokens = explode(',', $input);
        $single = count($tokens) === 1;
        $sorts = [];
        $seen = [];

        foreach ($tokens as $token) {
            if (count($sorts) >= $this->maxSorts) {
                break;
            }

            $token = trim($token);
            $descending = str_starts_with($token, '-');
            $name = $descending ? substr($token, 1) : $token;

            if (isset($seen[$name]) || ! (($this->columns[$name] ?? null)?->isSortable() ?? false)) {
                continue;
            }

            $seen[$name] = true;
            $direction = $descending || ($single && $requestedDirection === 'desc') ? 'desc' : 'asc';
            $sorts[] = new SortKey($name, $direction);
        }

        return $sorts;
    }

    /**
     * @return array<string, string>
     */
    private function columnSearch(mixed $input): array
    {
        $search = [];

        if (! is_array($input)) {
            return $search;
        }

        foreach ($input as $name => $value) {
            if (! is_string($name) || ! ($this->columns[$name] ?? null)?->isColumnSearchable()) {
                continue;
            }

            $text = $this->text($value);

            if ($text !== '') {
                $search[$name] = $text;
            }
        }

        return $search;
    }

    /**
     * @return array<string, string|list<string>|array<string, string>>
     */
    private function filters(mixed $input): array
    {
        $filters = [];

        if (! is_array($input)) {
            return $filters;
        }

        foreach ($input as $name => $value) {
            if (count($filters) >= $this->maxFilters) {
                break;
            }

            if (! is_string($name)) {
                continue;
            }

            $normalized = ($this->columns[$name] ?? null)?->filterStrategy()?->normalize($value);

            if ($normalized !== null) {
                $filters[$name] = $normalized;
            }
        }

        return $filters;
    }
}
