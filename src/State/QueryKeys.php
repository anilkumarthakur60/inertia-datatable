<?php

declare(strict_types=1);

namespace Anil\InertiaDataTable\State;

use InvalidArgumentException;

/**
 * The query-string key names one table reads and writes. A table name namespaces
 * every key ("users_q", "users_page") so several tables can share a page.
 */
final readonly class QueryKeys
{
    /** @var array<string, string> logical name => default key */
    public const DEFAULTS = [
        'search' => 'q',
        'sort' => 'sort',
        'direction' => 'dir',
        'filters' => 'filters',
        'page' => 'page',
        'per_page' => 'per_page',
        'column_search' => 'column_search',
        'cursor' => 'cursor',
    ];

    private const IDENTIFIER = '/^[A-Za-z][A-Za-z0-9_]*$/D';

    private function __construct(
        public string $search,
        public string $sort,
        public string $direction,
        public string $filters,
        public string $page,
        public string $perPage,
        public string $columnSearch,
        public string $cursor,
    ) {}

    /**
     * @param  array<string, string>  $overrides  logical name => key
     */
    public static function make(array $overrides = [], ?string $name = null): self
    {
        foreach (array_keys($overrides) as $logical) {
            if (! array_key_exists($logical, self::DEFAULTS)) {
                throw new InvalidArgumentException(sprintf(
                    'Unknown data table key [%s]. Known keys: %s.',
                    $logical,
                    implode(', ', array_keys(self::DEFAULTS)),
                ));
            }
        }

        if ($name !== null && ! preg_match(self::IDENTIFIER, $name)) {
            throw new InvalidArgumentException("Invalid data table name [{$name}]: use letters, digits and underscores, starting with a letter.");
        }

        $resolved = [];

        foreach (self::DEFAULTS as $logical => $default) {
            $key = $overrides[$logical] ?? $default;

            if (! is_string($key) || ! preg_match(self::IDENTIFIER, $key)) {
                throw new InvalidArgumentException("Invalid query-string key for [{$logical}]: keys must be plain identifiers.");
            }

            $resolved[$logical] = $name === null ? $key : "{$name}_{$key}";
        }

        if (count(array_unique($resolved)) !== count($resolved)) {
            throw new InvalidArgumentException('Data table query-string keys must be unique.');
        }

        return new self(
            $resolved['search'],
            $resolved['sort'],
            $resolved['direction'],
            $resolved['filters'],
            $resolved['page'],
            $resolved['per_page'],
            $resolved['column_search'],
            $resolved['cursor'],
        );
    }

    /**
     * @return array{search: string, sort: string, direction: string, filters: string, page: string, per_page: string, column_search: string, cursor: string}
     */
    public function toArray(): array
    {
        return [
            'search' => $this->search,
            'sort' => $this->sort,
            'direction' => $this->direction,
            'filters' => $this->filters,
            'page' => $this->page,
            'per_page' => $this->perPage,
            'column_search' => $this->columnSearch,
            'cursor' => $this->cursor,
        ];
    }
}
