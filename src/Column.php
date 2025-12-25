<?php

declare(strict_types=1);

namespace Anil\InertiaDataTable;

use Anil\InertiaDataTable\Contracts\Filter;
use Anil\InertiaDataTable\Filters\BooleanFilter;
use Anil\InertiaDataTable\Filters\CustomFilter;
use Anil\InertiaDataTable\Filters\DateRangeFilter;
use Anil\InertiaDataTable\Filters\MultiSelectFilter;
use Anil\InertiaDataTable\Filters\Options;
use Anil\InertiaDataTable\Filters\SelectFilter;
use Anil\InertiaDataTable\Filters\TextFilter;
use Anil\InertiaDataTable\Support\ColumnPath;
use Anil\InertiaDataTable\Support\Translate;
use Closure;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;
use Illuminate\Support\Traits\Macroable;
use Illuminate\Validation\Rule;
use InvalidArgumentException;

final class Column
{
    use Macroable;

    public const TYPE_TEXT = 'text';

    public const TYPE_NUMBER = 'number';

    public const TYPE_DATE = 'date';

    public const TYPE_DATETIME = 'datetime';

    public const TYPE_BOOLEAN = 'boolean';

    public const TYPE_BADGE = 'badge';

    public const TYPE_LINK = 'link';

    private const ALIGNMENTS = ['start', 'center', 'end'];

    private bool $searchable = false;

    private bool $columnSearchable = false;

    private bool $sortable = false;

    private ?Closure $sortCallback = null;

    private ?Filter $filter = null;

    private string|Closure|null $label = null;

    private string|Closure|null $description = null;

    private string $type = self::TYPE_TEXT;

    private string $align = 'start';

    private ?string $width = null;

    private bool $hidden = false;

    private bool $exportable = false;

    private ?Closure $exportResolver = null;

    /** @var array<string, mixed> */
    private array $meta = [];

    private ?Closure $valueResolver = null;

    private bool $computed = false;

    /** @var array{type: string, options: list<array{value: string, label: string}>}|null */
    private ?array $edit = null;

    /** @var list<mixed> */
    private array $editRules = [];

    private ?Closure $editableWhen = null;

    /** @var array<string, Closure|null> relation => optional constraint */
    private array $relations = [];

    private function __construct(
        private readonly string $name,
    ) {
        if (! ColumnPath::isSafe($name)) {
            throw new InvalidArgumentException("Invalid data table column [{$name}].");
        }
    }

    public static function make(string $name): self
    {
        return new self($name);
    }

    /**
     * Header text: a literal, a translation key (resolved through Laravel's translator when the
     * table resolves, so the request locale applies), or a closure returning a string.
     */
    public function label(string|Closure $label): self
    {
        $this->label = $label;

        return $this;
    }

    /**
     * Short help text for the header; same forms as label().
     */
    public function description(string|Closure $description): self
    {
        $this->description = $description;

        return $this;
    }

    /**
     * Display type hint for adapters: text, number, date, datetime, boolean, badge, link, or your own
     * lowercase identifier (e.g. "currency") that your custom cell renderer recognizes.
     */
    public function type(string $type): self
    {
        if (! preg_match('/^[a-z][a-z0-9_-]*$/D', $type)) {
            throw new InvalidArgumentException("Invalid column type [{$type}]: use a lowercase identifier.");
        }

        $this->type = $type;

        return $this;
    }

    /**
     * @param  'start'|'center'|'end'  $align
     */
    public function align(string $align): self
    {
        if (! in_array($align, self::ALIGNMENTS, true)) {
            throw new InvalidArgumentException('Column alignment must be one of: '.implode(', ', self::ALIGNMENTS).'.');
        }

        $this->align = $align;

        return $this;
    }

    /**
     * A width hint such as "8rem", "120px", "20%" or "12ch".
     */
    public function width(string $width): self
    {
        if (! preg_match('/^\d+(\.\d+)?(px|rem|em|ch|%)$/D', $width)) {
            throw new InvalidArgumentException("Invalid column width [{$width}]: use a number with px, rem, em, ch or %.");
        }

        $this->width = $width;

        return $this;
    }

    /**
     * Hidden by default. The data is still sent; adapters decide whether the user can reveal it.
     */
    public function hidden(bool $hidden = true): self
    {
        $this->hidden = $hidden;

        return $this;
    }

    /**
     * Include this column in CSV exports. Nothing is exported unless it is marked here.
     */
    public function exportable(bool $exportable = true): self
    {
        $this->exportable = $exportable;

        return $this;
    }

    /**
     * Format this column's CSV cell yourself (implies exportable). Return a scalar, null or an
     * array (written as JSON). The callback receives the model, never request input.
     *
     * @param  Closure(Model): mixed  $resolver
     */
    public function exportUsing(Closure $resolver): self
    {
        $this->exportable = true;
        $this->exportResolver = $resolver;

        return $this;
    }

    /**
     * Arbitrary serializable data passed through to adapters (scalars, null and arrays only).
     *
     * @param  array<string, mixed>  $meta
     */
    public function meta(array $meta): self
    {
        self::assertSerializable($meta, 'meta');

        $this->meta = array_replace($this->meta, $meta);

        return $this;
    }

    /**
     * Resolve the displayed value yourself for a column that maps to a real attribute. The result is
     * written to the row under this column's name. Search, sort and filters still use the real column.
     *
     * @param  Closure(Model): mixed  $resolver
     */
    public function value(Closure $resolver): self
    {
        $this->valueResolver = $resolver;

        return $this;
    }

    /**
     * A column with no database column behind it. It cannot be searched, sorted or filtered through the
     * database; the only allowed capabilities are sortUsing(), filterUsing() and a custom Filter.
     *
     * @param  Closure(Model): mixed  $resolver
     */
    public function computed(Closure $resolver): self
    {
        if ($this->searchable || $this->columnSearchable || ($this->sortable && $this->sortCallback === null) || self::isColumnBound($this->filter)) {
            throw new InvalidArgumentException("Computed column [{$this->name}] cannot use database-backed search, sort or filters.");
        }

        $this->computed = true;
        $this->valueResolver = $resolver;

        return $this;
    }

    /**
     * Relationships this column's value needs, loaded once for the whole page. A closure value
     * constrains the load, e.g. `['team' => fn ($q) => $q->select('id', 'name')]`.
     *
     * @param  string|array<int|string, string|Closure>  $relations
     */
    public function with(string|array $relations): self
    {
        foreach ((array) $relations as $key => $value) {
            $relation = is_int($key) ? $value : $key;
            $constraint = is_int($key) ? null : $value;

            if (! is_string($relation) || ! ColumnPath::isSafe($relation)) {
                throw new InvalidArgumentException('Invalid relationship name for data table column ['.$this->name.'].');
            }

            if ($constraint !== null && ! $constraint instanceof Closure) {
                throw new InvalidArgumentException('A relationship constraint must be a closure.');
            }

            $this->relations[$relation] = $constraint ?? ($this->relations[$relation] ?? null);
        }

        return $this;
    }

    public function searchable(bool $searchable = true): self
    {
        $this->assertDatabaseBacked('search', $searchable);

        $this->searchable = $searchable;

        return $this;
    }

    /**
     * Allow `column_search[name]=...` to search this column on its own (AND-combined).
     */
    public function columnSearchable(bool $searchable = true): self
    {
        $this->assertDatabaseBacked('search', $searchable);

        $this->columnSearchable = $searchable;

        return $this;
    }

    public function sortable(bool $sortable = true): self
    {
        if ($sortable && ColumnPath::isRelation($this->name)) {
            throw new InvalidArgumentException("Relationship column [{$this->name}] needs sortUsing() to be sortable.");
        }

        $this->assertDatabaseBacked('sort', $sortable);

        $this->sortable = $sortable;
        $this->sortCallback = $sortable ? $this->sortCallback : null;

        return $this;
    }

    /**
     * Make the column sortable through your own ordering logic (relationship or computed sorts).
     * The callback only receives a validated direction; it must not use request input.
     *
     * @param  Closure(Builder<Model>, 'asc'|'desc'): mixed  $callback
     */
    public function sortUsing(Closure $callback): self
    {
        $this->sortable = true;
        $this->sortCallback = $callback;

        return $this;
    }

    /**
     * Single-choice filter limited to the given options (value => label).
     *
     * @param  array<int|string, string>  $options
     */
    public function filterable(array $options): self
    {
        return $this->filter(new SelectFilter($options));
    }

    /**
     * Multiple-choice filter (IN) limited to the given options.
     *
     * @param  array<int|string, string>  $options
     */
    public function multiFilter(array $options): self
    {
        return $this->filter(new MultiSelectFilter($options));
    }

    public function booleanFilter(string $trueLabel = 'Yes', string $falseLabel = 'No'): self
    {
        return $this->filter(new BooleanFilter($trueLabel, $falseLabel));
    }

    /**
     * @param  'contains'|'starts_with'|'equals'  $mode
     */
    public function textFilter(string $mode = TextFilter::CONTAINS, int $maxLength = 100): self
    {
        return $this->filter(new TextFilter($mode, $maxLength));
    }

    public function dateRangeFilter(): self
    {
        return $this->filter(new DateRangeFilter);
    }

    /**
     * Custom query logic behind an allow-list of choices.
     *
     * @param  array<int|string, string>  $options
     * @param  Closure(Builder<Model>, string, string): mixed  $callback  ($query, $value, $column)
     */
    public function filterUsing(array $options, Closure $callback): self
    {
        return $this->filter(new CustomFilter($options, $callback));
    }

    /**
     * Attach any Filter strategy.
     */
    public function filter(Filter $filter): self
    {
        if ($this->computed && self::isColumnBound($filter)) {
            throw new InvalidArgumentException("Computed column [{$this->name}] cannot use a database-backed filter; use filterUsing() or a custom Filter.");
        }

        $this->filter = $filter;

        return $this;
    }

    public const EDIT_TYPES = ['text', 'number', 'date', 'select', 'toggle'];

    /**
     * Let users edit this column in place. `$type` is `text`, `number`, `date` or `toggle` (a switch for a
     * boolean); use `editableSelect()` for a fixed list of choices. The column must be a plain
     * database column on the table's own model. Every change is validated on the server by
     * `DataTable::update()`: the type's default rules apply unless `editRules()` replaces them.
     */
    public function editable(string $type = 'text'): self
    {
        if (! in_array($type, self::EDIT_TYPES, true) || $type === 'select') {
            throw new InvalidArgumentException('Editable type must be one of: text, number, date, toggle (use editableSelect() for a list).');
        }

        $this->assertEditable();
        $this->edit = ['type' => $type, 'options' => []];

        return $this;
    }

    /** A switch for a boolean column; shorthand for `editable('toggle')`. */
    public function toggleable(): self
    {
        return $this->editable('toggle');
    }

    /**
     * Edit this column by choosing from a fixed list (`value => label`). Only these values are accepted.
     *
     * @param  array<int|string, string>  $options
     */
    public function editableSelect(array $options): self
    {
        $this->assertEditable();
        $this->edit = ['type' => 'select', 'options' => (new Options($options))->toArray()];

        return $this;
    }

    /**
     * Validation rules for the edited value (Laravel rules, applied to the new value). Replaces the
     * defaults for the column's editable type.
     *
     * @param  list<mixed>  $rules
     */
    public function editRules(array $rules): self
    {
        $this->editRules = $rules;

        return $this;
    }

    /**
     * Decide per row whether this column may be edited. A row that fails the check shows a disabled
     * control and the server refuses the change with 403.
     *
     * @param  Closure(Model): bool  $callback
     */
    public function editableWhen(Closure $callback): self
    {
        $this->editableWhen = $callback;

        return $this;
    }

    public function editType(): ?string
    {
        return $this->edit['type'] ?? null;
    }

    public function canEdit(Model $model): bool
    {
        return $this->edit !== null && ($this->editableWhen === null || ($this->editableWhen)($model) === true);
    }

    public function hasEditCondition(): bool
    {
        return $this->editableWhen !== null;
    }

    /**
     * @return list<mixed>
     */
    public function editValidation(): array
    {
        if ($this->editRules !== []) {
            return $this->editRules;
        }

        return match ($this->edit['type'] ?? null) {
            'toggle' => ['required', 'boolean'],
            'number' => ['required', 'numeric'],
            'date' => ['required', 'date'],
            'select' => ['required', Rule::in(array_column($this->edit['options'] ?? [], 'value'))],
            default => ['nullable', 'string', 'max:255'],
        };
    }

    public function name(): string
    {
        return $this->name;
    }

    public function isSearchable(): bool
    {
        return $this->searchable;
    }

    public function isColumnSearchable(): bool
    {
        return $this->columnSearchable;
    }

    public function isSortable(): bool
    {
        return $this->sortable;
    }

    public function sortStrategy(): ?Closure
    {
        return $this->sortCallback;
    }

    public function isFilterable(): bool
    {
        return $this->filter !== null;
    }

    public function filterStrategy(): ?Filter
    {
        return $this->filter;
    }

    public function acceptsFilter(string $value): bool
    {
        return $this->filter?->normalize($value) !== null;
    }

    public function isExportable(): bool
    {
        return $this->exportable;
    }

    public function hasExportResolver(): bool
    {
        return $this->exportResolver !== null;
    }

    public function resolveExport(Model $model): mixed
    {
        return $this->exportResolver === null ? null : ($this->exportResolver)($model);
    }

    public function isComputed(): bool
    {
        return $this->computed;
    }

    public function hasValueResolver(): bool
    {
        return $this->valueResolver !== null;
    }

    public function resolveValue(Model $model): mixed
    {
        return $this->valueResolver === null ? null : ($this->valueResolver)($model);
    }

    /**
     * @return array<string, Closure|null>
     */
    public function relations(): array
    {
        return $this->relations;
    }

    /**
     * @return array{
     *   key: string, label: string, description: string|null, type: string, align: string, width: string|null,
     *   hidden: bool, meta: array<string, mixed>, searchable: bool, column_searchable: bool, sortable: bool,
     *   filterable: bool, options: list<array{value: string, label: string}>, filter: array<string, mixed>|null
     * }
     */
    public function toArray(): array
    {
        $filter = $this->filter?->toArray();

        return [
            'key' => $this->name,
            'label' => $this->text($this->label) ?? Str::of(ColumnPath::leaf($this->name))->replace('_', ' ')->title()->toString(),
            'description' => $this->text($this->description),
            'type' => $this->type,
            'align' => $this->align,
            'width' => $this->width,
            'hidden' => $this->hidden,
            'meta' => $this->meta,
            'searchable' => $this->searchable,
            'column_searchable' => $this->columnSearchable,
            'sortable' => $this->sortable,
            'filterable' => $this->filter !== null,
            'options' => $filter['options'] ?? [],
            'filter' => $filter,
            'edit' => $this->edit,
        ];
    }

    private function text(string|Closure|null $value): ?string
    {
        if ($value instanceof Closure) {
            $value = $value();

            if (! is_string($value)) {
                throw new InvalidArgumentException("A label or description closure for column [{$this->name}] must return a string.");
            }

            return $value;
        }

        return $value === null ? null : Translate::text($value);
    }

    private function assertEditable(): void
    {
        if ($this->computed || str_contains($this->name, '.')) {
            throw new InvalidArgumentException("Column [{$this->name}] cannot be edited: only plain database columns on the table's own model can.");
        }
    }

    private function assertDatabaseBacked(string $capability, bool $enabling): void
    {
        if ($enabling && $this->computed) {
            throw new InvalidArgumentException("Computed column [{$this->name}] cannot be {$capability}ed through the database.");
        }
    }

    private static function isColumnBound(?Filter $filter): bool
    {
        return $filter instanceof SelectFilter
            || $filter instanceof MultiSelectFilter
            || $filter instanceof BooleanFilter
            || $filter instanceof TextFilter
            || $filter instanceof DateRangeFilter;
    }

    /**
     * @param  array<array-key, mixed>  $value
     */
    private static function assertSerializable(array $value, string $what): void
    {
        foreach ($value as $item) {
            if (is_array($item)) {
                self::assertSerializable($item, $what);
            } elseif ($item !== null && ! is_scalar($item)) {
                throw new InvalidArgumentException("Column {$what} must contain only scalars, null and arrays.");
            }
        }
    }
}
