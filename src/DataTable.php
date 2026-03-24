<?php

declare(strict_types=1);

namespace Anil\InertiaDataTable;

use Anil\InertiaDataTable\Config\TableSettings;
use Anil\InertiaDataTable\Contracts\ConfiguresTable;
use Anil\InertiaDataTable\Contracts\TableDefinition;
use Anil\InertiaDataTable\Export\CsvExporter;
use Anil\InertiaDataTable\Query\FilterApplier;
use Anil\InertiaDataTable\Query\Paginate;
use Anil\InertiaDataTable\Query\RelationLoader;
use Anil\InertiaDataTable\Query\RowReorderer;
use Anil\InertiaDataTable\Query\SearchApplier;
use Anil\InertiaDataTable\Query\SortApplier;
use Anil\InertiaDataTable\State\QueryKeys;
use Anil\InertiaDataTable\State\StateResolver;
use Anil\InertiaDataTable\State\TableState;
use Anil\InertiaDataTable\Support\RowProjector;
use Closure;
use Illuminate\Container\Container;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasOneOrMany;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Traits\Macroable;
use Illuminate\Validation\ValidationException;
use InvalidArgumentException;
use LogicException;
use Symfony\Component\HttpFoundation\StreamedResponse;

final class DataTable
{
    use Macroable;

    /** @var list<Column> */
    private array $columns = [];

    /** @var list<int> */
    private array $perPageOptions;

    private int $defaultPerPage;

    private int $maxSearchLength;

    private int $maxFilters;

    private int $maxSorts;

    private string $paginationMode;

    /** @var array<string, string> logical name => key */
    private array $keys;

    private ?string $name = null;

    private string $defaultSort = '';

    private int $exportMaxRows;

    private int $exportChunkSize;

    private bool $exportBom;

    /** @var array<string, mixed> */
    private array $defaultFilters = [];

    /** @var list<Closure> */
    private array $queryTaps = [];

    /** @var list<Closure> */
    private array $rowMappers = [];

    private ?Closure $rowBuilder = null;

    private bool $onlyDeclared = false;

    /** @var list<string> */
    private array $alwaysInclude = [];

    /** @var array<string, mixed>|Closure|null */
    private array|Closure|null $extra = null;

    /** @var array{column: string, url: string}|null */
    private ?array $reorderable = null;

    private ?string $editUrl = null;

    /**
     * @param  Builder<Model>  $query
     */
    private function __construct(
        private readonly Builder $query,
        TableSettings $settings,
    ) {
        $this->perPageOptions = $settings->perPageOptions;
        $this->defaultPerPage = $settings->defaultPerPage;
        $this->maxSearchLength = $settings->maxSearchLength;
        $this->maxFilters = $settings->maxFilters;
        $this->maxSorts = $settings->maxSorts;
        $this->paginationMode = $settings->pagination;
        $this->keys = $settings->keys;
        $this->exportMaxRows = $settings->exportMaxRows;
        $this->exportChunkSize = $settings->exportChunkSize;
        $this->exportBom = $settings->exportBom;
    }

    /**
     * @param  Builder<Model>|HasOneOrMany<Model, Model, mixed>  $query  An already-authorized, tenant-scoped
     *                                                                   query. A hasMany/morphMany/hasOne relation (`$team->users()`) is accepted; for other relation
     *                                                                   types start from the related model's query.
     */
    public static function make(Builder|HasOneOrMany $query): self
    {
        return new self($query instanceof HasOneOrMany ? $query->getQuery() : $query, TableSettings::fromConfig());
    }

    /**
     * Build a table from a reusable definition class or instance. Class names are resolved through the
     * container, so constructor dependencies are injected.
     *
     * @param  TableDefinition|class-string<TableDefinition>  $definition
     */
    public static function from(TableDefinition|string $definition): self
    {
        if (is_string($definition)) {
            $definition = Container::getInstance()->make($definition);
        }

        if (! $definition instanceof TableDefinition) {
            throw new InvalidArgumentException('A table definition must implement '.TableDefinition::class.'.');
        }

        $table = self::make($definition->query())->columns($definition->columns());

        if ($definition instanceof ConfiguresTable) {
            $definition->configure($table);
        }

        return $table;
    }

    /**
     * @param  list<Column>  $columns
     */
    public function columns(array $columns): self
    {
        $indexed = [];

        foreach ($columns as $column) {
            if (! $column instanceof Column) {
                throw new InvalidArgumentException('Data table columns must be Column instances.');
            }

            if (isset($indexed[$column->name()])) {
                throw new InvalidArgumentException("Duplicate data table column [{$column->name()}].");
            }

            $indexed[$column->name()] = $column;
        }

        $this->columns = array_values($indexed);

        return $this;
    }

    /**
     * @param  list<int>  $options
     */
    public function perPageOptions(array $options, int $default = 10): self
    {
        $options = array_values(array_unique(array_filter($options, static fn (int $value): bool => $value > 0)));

        TableSettings::assertPerPage($options, $default);

        $this->perPageOptions = $options;
        $this->defaultPerPage = $default;

        return $this;
    }

    public function maxSearchLength(int $length): self
    {
        if ($length < 1) {
            throw new InvalidArgumentException('The maximum search length must be positive.');
        }

        $this->maxSearchLength = $length;

        return $this;
    }

    public function maxFilters(int $limit): self
    {
        if ($limit < 1) {
            throw new InvalidArgumentException('The maximum number of filters must be positive.');
        }

        $this->maxFilters = $limit;

        return $this;
    }

    public function maxSorts(int $limit): self
    {
        if ($limit < 1) {
            throw new InvalidArgumentException('The maximum number of sort keys must be positive.');
        }

        $this->maxSorts = $limit;

        return $this;
    }

    /**
     * Largest CSV export allowed. Bigger exports are refused with an HTTP 422 before any output.
     */
    public function maxExportRows(int $limit): self
    {
        if ($limit < 1) {
            throw new InvalidArgumentException('The maximum number of export rows must be positive.');
        }

        $this->exportMaxRows = $limit;

        return $this;
    }

    /**
     * Name the table. Every query-string key is prefixed with "{name}_" so several tables
     * can share one page: `users_q`, `users_sort`, `users_page`, ...
     */
    public function name(string $name): self
    {
        QueryKeys::make($this->keys, $name);

        $this->name = $name;

        return $this;
    }

    /**
     * Override query-string key names for this table, e.g. `['search' => 'search', 'per_page' => 'limit']`.
     * Known keys: search, sort, direction, filters, page, per_page, column_search, cursor.
     *
     * @param  array<string, string>  $keys
     */
    public function keys(array $keys): self
    {
        $merged = array_merge($this->keys, $keys);
        QueryKeys::make($merged, $this->name);

        $this->keys = $merged;

        return $this;
    }

    /**
     * 'length' (default, total count), 'simple' (no COUNT query) or 'cursor' (keyset).
     */
    public function paginationMode(string $mode): self
    {
        if (! in_array($mode, TableSettings::PAGINATION_MODES, true)) {
            throw new InvalidArgumentException(sprintf(
                'Unsupported pagination mode [%s]. Use: %s.',
                $mode,
                implode(', ', TableSettings::PAGINATION_MODES),
            ));
        }

        $this->paginationMode = $mode;

        return $this;
    }

    /**
     * Sort applied when the request carries no sort key. Same syntax as the URL: `name` or `-created_at,name`.
     * Validated when the table resolves; an unsortable column throws.
     */
    public function defaultSort(string $sort): self
    {
        $this->defaultSort = $sort;

        return $this;
    }

    /**
     * Filters applied when the request carries no filters key. Values use the filter's request
     * shape and are validated when the table resolves; an invalid default throws.
     *
     * @param  array<string, mixed>  $filters
     */
    public function defaultFilters(array $filters): self
    {
        $this->defaultFilters = $filters;

        return $this;
    }

    /**
     * Adjust the cloned query after search, filters and sorting, before pagination. The callback
     * receives the builder and the validated state array; it never sees raw request input.
     * Call it more than once to add several hooks.
     *
     * @param  Closure(Builder<Model>, array<string, mixed>): mixed  $callback
     */
    public function tapQuery(Closure $callback): self
    {
        $this->queryTaps[] = $callback;

        return $this;
    }

    /**
     * Transform each serialized row. The callback receives the row array and its model, and must
     * return an array. Runs after projection and column value resolvers. May be called repeatedly.
     *
     * @param  Closure(array<string, mixed>, Model): array<string, mixed>  $callback
     */
    public function mapRows(Closure $callback): self
    {
        $this->rowMappers[] = $callback;

        return $this;
    }

    /**
     * Replace the default row serialization (`Model::toArray()`) with your own projection. Opt-in:
     * you are responsible for not exposing sensitive attributes.
     *
     * @param  Closure(Model): array<string, mixed>  $projector
     */
    public function rows(Closure $projector): self
    {
        $this->rowBuilder = $projector;

        return $this;
    }

    /**
     * Narrow each row to the declared columns plus the primary key (and any extra keys given).
     * Built from `Model::toArray()`, so hidden attributes stay hidden.
     *
     * @param  list<string>  $alsoInclude
     */
    public function onlyDeclaredColumns(array $alsoInclude = []): self
    {
        $this->onlyDeclared = true;
        $this->alwaysInclude = array_values($alsoInclude);

        return $this;
    }

    /**
     * Let users drag rows to reorder them. `$column` is an integer position column that is declared,
     * sortable and database-backed; `$url` is the route that calls `reorder()` (POST). The drag handles
     * are active while the table is sorted by that column, ascending, so `defaultSort($column)` is the
     * usual companion.
     */
    public function reorderable(string $column, string $url): self
    {
        if (preg_match('#^(/(?!/)|https?://)\S+$#', $url) !== 1) {
            throw new InvalidArgumentException('The reorder URL must be a path starting with "/" or an http(s) URL.');
        }

        $this->reorderable = ['column' => $column, 'url' => $url];

        return $this;
    }

    /**
     * Apply a row move sent by the drag handles: `{id, target, position: before|after}`. Both rows must
     * be visible to the table's base query, otherwise the response is 404. Call it from a POST route that
     * is protected exactly like the table route; it returns JSON `{id, position}`.
     */
    public function reorder(?Request $request = null): JsonResponse
    {
        $column = $this->reorderColumn();
        $request ??= request();

        // JSON numbers are fine as ids; everything else must already be a string.
        $input = array_map(
            static fn (mixed $value): mixed => is_int($value) ? (string) $value : $value,
            $request->only(['id', 'target', 'position']),
        );

        $data = Validator::make($input, [
            'id' => ['required', 'string', 'max:191'],
            'target' => ['required', 'string', 'max:191', 'different:id'],
            'position' => ['required', 'in:before,after'],
        ])->validate();

        $position = (new RowReorderer($this->query, $column))->move($data['id'], $data['target'], $data['position']);

        return response()->json(['id' => $data['id'], 'position' => $position]);
    }

    /**
     * Enable in-place editing for the columns marked `editable()`, `toggleable()` or `editableSelect()`.
     * `$url` is the route that calls `update()` (POST).
     */
    public function editable(string $url): self
    {
        if (preg_match('#^(/(?!/)|https?://)\S+$#', $url) !== 1) {
            throw new InvalidArgumentException('The edit URL must be a path starting with "/" or an http(s) URL.');
        }

        $this->editUrl = $url;

        return $this;
    }

    /**
     * Apply one cell edit sent by the table: `{id, column, value}`. The row must be visible to the
     * table's base query (404 otherwise), the column must be declared editable (422), the row must pass
     * its `editableWhen()` check (403) and the value must pass the column's rules (422). The change is
     * saved through the model, so casts, events and `updated_at` apply. Returns JSON
     * `{id, column, value, row}` with the saved state. Protect the route like the table route.
     */
    public function update(?Request $request = null): JsonResponse
    {
        if ($this->editUrl === null) {
            throw new LogicException('Call editable() before update().');
        }

        $request ??= request();
        $input = array_map(
            static fn (mixed $value): mixed => is_int($value) ? (string) $value : $value,
            $request->only(['id', 'column']),
        );

        $data = Validator::make($input, [
            'id' => ['required', 'string', 'max:191'],
            'column' => ['required', 'string', 'max:191'],
        ])->validate();

        $column = null;

        foreach ($this->columns as $candidate) {
            if ($candidate->name() === $data['column'] && $candidate->editType() !== null) {
                $column = $candidate;
            }
        }

        if ($column === null) {
            throw ValidationException::withMessages(['column' => 'This column cannot be edited.']);
        }

        $value = Validator::make(['value' => $request->input('value')], ['value' => $column->editValidation()])
            ->setAttributeNames(['value' => $column->toArray()['label']])
            ->validate()['value'];

        return $this->query->getModel()->getConnection()->transaction(function () use ($data, $column, $value): JsonResponse {
            $model = (clone $this->query)->setEagerLoads([])->reorder()
                ->where($this->query->getModel()->getQualifiedKeyName(), $data['id'])
                ->lockForUpdate()
                ->first();

            if (! $model instanceof Model) {
                abort(404);
            }

            if (! $column->canEdit($model)) {
                abort(403);
            }

            $model->forceFill([$column->name() => $column->editType() === 'toggle' ? (bool) $value : $value])->save();

            $row = $this->row($model);

            return response()->json(['id' => $data['id'], 'column' => $column->name(), 'value' => Arr::get($row, $column->name()), 'row' => $row]);
        });
    }

    /**
     * Extra serializable data returned as `extra` in the payload, e.g. permission flags computed by the
     * application. A closure receives the final rows and the validated state array.
     *
     * @param  array<string, mixed>|Closure(list<array<string, mixed>>, array<string, mixed>): array<string, mixed>  $extra
     */
    public function extra(array|Closure $extra): self
    {
        $this->extra = $extra;

        return $this;
    }

    /**
     * Resolve validated request state and return a serializable Inertia prop.
     *
     * @return array{
     *   name: string|null,
     *   keys: array{search: string, sort: string, direction: string, filters: string, page: string, per_page: string, column_search: string, cursor: string},
     *   data: list<array<string, mixed>>,
     *   extra?: array<string, mixed>,
     *   meta: array<string, mixed>,
     *   per_page_options: list<int>,
     *   columns: list<array<string, mixed>>,
     *   defaults: array{sorts: list<array{column: string, direction: 'asc'|'desc'}>, filters: array<string, string|list<string>|array<string, string>>, per_page: int},
     *   state: array{search: string, sort: string, direction: 'asc'|'desc', per_page: int, page: int, filters: array<string, string|list<string>|array<string, string>>, sorts: list<array{column: string, direction: 'asc'|'desc'}>, column_search: array<string, string>, cursor: string}
     * }
     */
    public function resolve(?Request $request = null): array
    {
        $request ??= request();
        $keys = $this->queryKeys();
        $resolver = $this->resolver($keys);
        $state = $resolver->resolve($request);
        $query = $this->filteredQuery($state);

        $page = (new Paginate($this->paginationMode, $keys))->run($query, $state, $request->url());

        $rows = array_map(fn (Model $model): array => $this->row($model), $page['items']);
        $finalState = $page['state']->toArray();

        $payload = [
            'name' => $this->name,
            'keys' => $keys->toArray(),
            'data' => $rows,
            'meta' => $page['meta'],
            'per_page_options' => $this->perPageOptions,
            'columns' => array_map(static fn (Column $column): array => $column->toArray(), $this->columns),
            'defaults' => $resolver->defaults()->toArray(),
            'state' => $finalState,
        ];

        if ($this->reorderable !== null) {
            $this->reorderColumn();
            $payload['reorder'] = $this->reorderable;
        }

        if ($this->editUrl !== null) {
            $payload['edit'] = ['url' => $this->editUrl];
        }

        if ($this->extra !== null) {
            $extra = $this->extra instanceof Closure ? ($this->extra)($rows, $finalState) : $this->extra;

            if (! is_array($extra)) {
                throw new InvalidArgumentException('The extra() callback must return an array.');
            }

            $payload['extra'] = $extra;
        }

        return $payload;
    }

    /**
     * Stream the filtered table as CSV. Uses the same base query and validated state (search, filters,
     * sort) as resolve(), ignores pagination, and writes only columns marked `exportable()`.
     *
     * The export is streamed in chunks, never loaded whole. If the result has more than
     * `maxExportRows()` rows it is refused with an HTTP 422 (`ExportTooLargeException`) before any
     * output is sent. Protect the export route exactly like the table route.
     *
     * @param  string|null  $filename  Developer-chosen file name; never taken from the request.
     */
    public function export(?Request $request = null, ?string $filename = null): StreamedResponse
    {
        $columns = array_values(array_filter($this->columns, static fn (Column $column): bool => $column->isExportable()));

        if ($columns === []) {
            throw new InvalidArgumentException('Mark at least one column exportable() before calling export().');
        }

        $request ??= request();
        $state = $this->resolver($this->queryKeys())->resolve($request);
        $query = $this->filteredQuery($state);

        $name = preg_replace('/[^A-Za-z0-9._-]/', '_', $filename ?? 'export-'.date('Ymd-His').'.csv') ?? 'export.csv';
        $name = str_ends_with(strtolower($name), '.csv') ? $name : $name.'.csv';

        return (new CsvExporter($columns, $this->exportMaxRows, $this->exportChunkSize, $this->exportBom))
            ->stream($query, fn (Model $model): array => $this->row($model), $name);
    }

    /**
     * The validated reorder column. Checked lazily because columns() may be declared after reorderable().
     */
    private function reorderColumn(): string
    {
        if ($this->reorderable === null) {
            throw new LogicException('Call reorderable() before reorder().');
        }

        $name = $this->reorderable['column'];

        foreach ($this->columns as $column) {
            if ($column->name() === $name) {
                if ($column->isComputed() || ! $column->isSortable()) {
                    throw new InvalidArgumentException("The reorder column [{$name}] must be a sortable, database-backed column.");
                }

                return $name;
            }
        }

        throw new InvalidArgumentException("The reorder column [{$name}] is not a declared column.");
    }

    private function queryKeys(): QueryKeys
    {
        return QueryKeys::make($this->keys, $this->name);
    }

    private function resolver(QueryKeys $keys): StateResolver
    {
        return new StateResolver(
            $this->columns,
            $keys,
            $this->perPageOptions,
            $this->defaultPerPage,
            $this->maxSearchLength,
            $this->maxFilters,
            $this->maxSorts,
            $this->defaultSort,
            $this->defaultFilters,
        );
    }

    /**
     * The clone of the base query with relations, search, filters, sort and query hooks applied.
     *
     * @return Builder<Model>
     */
    private function filteredQuery(TableState $state): Builder
    {
        $query = clone $this->query;

        (new RelationLoader($this->columns))->apply($query);
        $search = new SearchApplier($this->columns);
        $search->apply($query, $state->search);
        $search->applyColumns($query, $state->columnSearch);
        (new FilterApplier($this->columns))->apply($query, $state->filters);
        (new SortApplier($this->columns))->apply($query, $state->sorts);

        foreach ($this->queryTaps as $tap) {
            $tap($query, $state->toArray());
        }

        return $query;
    }

    /**
     * @return array<string, mixed>
     */
    private function row(Model $model): array
    {
        $row = $this->rowBuilder !== null ? ($this->rowBuilder)($model) : $model->toArray();

        if (! is_array($row)) {
            throw new InvalidArgumentException('The rows() projection must return an array.');
        }

        if ($this->onlyDeclared) {
            $row = RowProjector::project($row, $this->columns, $model->getKeyName(), $this->alwaysInclude);
        }

        foreach ($this->columns as $column) {
            if ($column->hasValueResolver()) {
                Arr::set($row, $column->name(), $column->resolveValue($model));
            }
        }

        foreach ($this->rowMappers as $mapper) {
            $row = $mapper($row, $model);

            if (! is_array($row)) {
                throw new InvalidArgumentException('A mapRows() callback must return an array.');
            }
        }

        $locked = [];

        foreach ($this->columns as $column) {
            if ($column->hasEditCondition() && ! $column->canEdit($model)) {
                $locked[] = $column->name();
            }
        }

        if ($locked !== []) {
            $row['_locked'] = $locked;
        }

        return $row;
    }
}
