<?php

declare(strict_types=1);

namespace Anil\InertiaDataTable\Config;

use Anil\InertiaDataTable\State\QueryKeys;
use Illuminate\Container\Container;
use InvalidArgumentException;

/**
 * Immutable, validated table defaults. Built from the `inertia-datatable` config when it
 * is available and from built-in values otherwise. Invalid configuration throws; it is
 * never silently replaced.
 */
final readonly class TableSettings
{
    public const PAGINATION_MODES = ['length', 'simple', 'cursor'];

    /**
     * @param  list<int>  $perPageOptions
     * @param  array<string, string>  $keys  logical name => key
     */
    public function __construct(
        public array $perPageOptions = [10, 25, 50, 100],
        public int $defaultPerPage = 10,
        public int $maxSearchLength = 200,
        public int $maxFilters = 20,
        public int $maxSorts = 3,
        public string $pagination = 'length',
        public array $keys = QueryKeys::DEFAULTS,
        public int $exportMaxRows = 50000,
        public int $exportChunkSize = 500,
        public bool $exportBom = true,
    ) {
        self::assertPerPage($perPageOptions, $defaultPerPage);

        foreach (['max_search_length' => $maxSearchLength, 'max_filters' => $maxFilters, 'max_sorts' => $maxSorts, 'export.max_rows' => $exportMaxRows, 'export.chunk_size' => $exportChunkSize] as $name => $limit) {
            if ($limit < 1) {
                throw new InvalidArgumentException("Data table config [{$name}] must be a positive integer.");
            }
        }

        if (! in_array($pagination, self::PAGINATION_MODES, true)) {
            throw new InvalidArgumentException(sprintf(
                'Data table config [pagination] must be one of: %s.',
                implode(', ', self::PAGINATION_MODES),
            ));
        }

        QueryKeys::make($keys); // validates names, identifiers and uniqueness
    }

    /**
     * @param  list<int>  $options
     */
    public static function assertPerPage(array $options, int $default): void
    {
        if ($options === [] || array_filter($options, static fn (mixed $v): bool => ! is_int($v) || $v < 1) !== []) {
            throw new InvalidArgumentException('The page-size options must be a non-empty list of positive integers.');
        }

        if (! in_array($default, $options, true)) {
            throw new InvalidArgumentException('The page-size options must include the default.');
        }
    }

    public static function fromConfig(): self
    {
        $config = null;

        if (Container::getInstance()->bound('config')) {
            $config = Container::getInstance()->make('config')->get('inertia-datatable');
        }

        return self::fromArray(is_array($config) ? $config : []);
    }

    /**
     * @param  array<string, mixed>  $config
     */
    public static function fromArray(array $config): self
    {
        $keys = $config['keys'] ?? [];

        if (! is_array($keys)) {
            throw new InvalidArgumentException('Data table config [keys] must be an array.');
        }

        $export = $config['export'] ?? [];

        if (! is_array($export)) {
            throw new InvalidArgumentException('Data table config [export] must be an array.');
        }

        $bom = $export['bom'] ?? true;

        if (! is_bool($bom)) {
            throw new InvalidArgumentException('Data table config [export.bom] must be a boolean.');
        }

        $options = $config['per_page_options'] ?? [10, 25, 50, 100];

        return new self(
            perPageOptions: is_array($options) ? array_values($options) : [],
            defaultPerPage: self::integer($config, 'default_per_page', 10),
            maxSearchLength: self::integer($config, 'max_search_length', 200),
            maxFilters: self::integer($config, 'max_filters', 20),
            maxSorts: self::integer($config, 'max_sorts', 3),
            pagination: is_string($config['pagination'] ?? 'length') ? ($config['pagination'] ?? 'length') : '',
            keys: array_merge(QueryKeys::DEFAULTS, $keys),
            exportMaxRows: self::integer($export, 'max_rows', 50000),
            exportChunkSize: self::integer($export, 'chunk_size', 500),
            exportBom: $bom,
        );
    }

    /**
     * @param  array<string, mixed>  $config
     */
    private static function integer(array $config, string $key, int $default): int
    {
        $value = $config[$key] ?? $default;

        if (! is_int($value)) {
            throw new InvalidArgumentException("Data table config [{$key}] must be an integer.");
        }

        return $value;
    }
}
