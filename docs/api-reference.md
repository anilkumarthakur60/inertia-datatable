# API reference

## `Anil\InertiaDataTable\DataTable`

| Method                                                       | Description                                                                                                                                                              |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `DataTable::make(Builder\|HasOneOrMany $query)`              | Start a table from an authorized Eloquent query or a hasMany/morphMany/hasOne relation                                                                                   |
| `DataTable::from(TableDefinition\|class-string)`             | Start from a reusable definition (container-resolved)                                                                                                                    |
| `columns(list<Column>)`                                      | Declare columns; throws on non-`Column` or duplicate names                                                                                                               |
| `perPageOptions(list<int>, int $default = 10)`               | Allowed page sizes; default must be included                                                                                                                             |
| `maxSearchLength(int)`                                       | Default 200                                                                                                                                                              |
| `maxFilters(int)`                                            | Default 20                                                                                                                                                               |
| `maxSorts(int)`                                              | Default 3                                                                                                                                                                |
| `name(string)`                                               | Namespace all query-string keys with `{name}_`                                                                                                                           |
| `keys(array)`                                                | Override query-string key names                                                                                                                                          |
| `paginationMode('length'\|'simple'\|'cursor')`               | Default `length`                                                                                                                                                         |
| `defaultSort(string)`                                        | Sort used when the request has no sort key                                                                                                                               |
| `defaultFilters(array)`                                      | Filters used when the request has no filters key                                                                                                                         |
| `tapQuery(Closure)`                                          | Hook on the cloned query before pagination; `($query, array $state)`                                                                                                     |
| `mapRows(Closure)`                                           | Transform each row; `(array $row, Model $model): array`                                                                                                                  |
| `rows(Closure)`                                              | Replace row serialization (opt-in)                                                                                                                                       |
| `onlyDeclaredColumns(array $also = [])`                      | Send only declared columns + primary key                                                                                                                                 |
| `extra(array\|Closure)`                                      | Application data returned as `extra`                                                                                                                                     |
| `editable(string $url)` / `update(?Request)`                 | Enable in-place editing for `editable()`, `toggleable()` and `editableSelect()` columns, and the POST handler that saves one cell. See [Editing](guide/interactions.md)  |
| `reorderable(string $column, string $url)`                   | Enable row dragging: an integer position column (declared, sortable, database-backed) and the POST route that calls `reorder()`. See [Reordering](guide/reordering.md)   |
| `reorder(?Request $request = null)`                          | Apply a move `{id, target, position: before\|after}` inside the base query's scope; returns JSON `{id, position}`; 404 for rows outside the query, 422 for invalid input |
| `maxExportRows(int)`                                         | Largest allowed CSV export (default 50,000)                                                                                                                              |
| `export(?Request $request = null, ?string $filename = null)` | Stream the filtered table as CSV (`StreamedResponse`)                                                                                                                    |
| `resolve(?Request $request = null)`                          | Validate state, run the query, return the payload                                                                                                                        |

## `Anil\InertiaDataTable\Column`

| Method                                                        | Description                                             |
| ------------------------------------------------------------- | ------------------------------------------------------- |
| `Column::make(string $name)`                                  | Plain or dotted identifier                              |
| `label(string\|Closure)`                                      | Header text (literal, translation key or closure)       |
| `description(string\|Closure)`                                | Header help text                                        |
| `type(string)`                                                | Display type hint                                       |
| `align('start'\|'center'\|'end')`                             | Alignment                                               |
| `width(string)`                                               | Width hint (`8rem`, `20%`, ...)                         |
| `hidden(bool = true)`                                         | Hidden by default                                       |
| `meta(array)`                                                 | Serializable pass-through data                          |
| `exportable(bool = true)`                                     | Include in CSV export                                   |
| `exportUsing(Closure)`                                        | Format the CSV cell from the model (implies exportable) |
| `value(Closure)`                                              | Resolve the displayed value for a real attribute        |
| `computed(Closure)`                                           | Column with no database backing                         |
| `with(string\|array)`                                         | Eager-load relations once, optionally constrained       |
| `searchable(bool = true)`                                     | Global search                                           |
| `columnSearchable(bool = true)`                               | `column_search[name]`                                   |
| `sortable(bool = true)`                                       | Plain columns only                                      |
| `sortUsing(Closure)`                                          | Custom/relationship sort                                |
| `filterable(array $options)`                                  | Select filter                                           |
| `multiFilter(array $options)`                                 | Multi-select filter                                     |
| `booleanFilter(string $true = 'Yes', string $false = 'No')`   | Boolean filter                                          |
| `textFilter(string $mode = 'contains', int $maxLength = 100)` | Text filter                                             |
| `dateRangeFilter()`                                           | Date range filter                                       |
| `filterUsing(array $options, Closure)`                        | Custom filter over an allow-list                        |
| `filter(Filter)`                                              | Any filter strategy                                     |
| `editable('text'\|'number'\|'date'\|'toggle')`                | Edit a plain database column in place                   |
| `toggleable()`                                                | Shorthand for `editable('toggle')`                      |
| `editableSelect(array $options)`                              | Edit by choosing a fixed option                         |
| `editRules(list<mixed>)`                                      | Replace the editable column's Laravel validation rules  |
| `editableWhen(Closure)`                                       | Per-row authorization/eligibility callback              |

## Query parameters

Key names below are the defaults; they change with `name()`, `keys()` and config (see [Configuration](guide/configuration.md)). The payload's `keys` reports the effective names.

| Key                  | Example                   | Notes                                                |
| -------------------- | ------------------------- | ---------------------------------------------------- |
| `q`                  | `q=ann`                   | Global search                                        |
| `column_search[col]` | `column_search[name]=ann` | Opt-in columns                                       |
| `sort`               | `sort=name,-email`        | `-` prefix = descending                              |
| `dir`                | `dir=desc`                | Only for a single, unprefixed `sort`                 |
| `filters[col]`       | `filters[status]=active`  | Shape depends on filter type                         |
| `page`               | `page=2`                  | Clamped to the last page (length) or page 1 (simple) |
| `cursor`             | `cursor=...`              | Cursor mode only                                     |
| `per_page`           | `per_page=25`             | Must be a configured option                          |

## Payload

```ts
{
  name: string | null               // table name, when set
  keys: { search, sort, direction, filters, page, per_page, column_search, cursor }  // effective query-string keys
  data: Row[]                       // Model::toArray() per row
  meta: {
    mode: 'length' | 'simple' | 'cursor'
    current_page: number | null     // null in cursor mode
    from: number | null, to: number | null
    last_page: number | null        // length only
    total: number | null            // length only
    has_more: boolean
    per_page: number
    path: string                    // the request URL
    next_cursor?: string | null     // cursor only
    prev_cursor?: string | null
  }
  per_page_options: number[]
  reorder?: { column: string, url: string }  // only when reorderable() is set
  edit?: { url: string }                 // only when editable() is set
  extra?: Record<string, unknown>    // from DataTable::extra(), only when set
  columns: [{
    key, label, description, type, align, width, hidden, meta,
    searchable, column_searchable, sortable, filterable,
    options: { value, label }[],    // select-like filters (kept for compatibility)
    filter: { type, ... } | null,   // select | multi_select | boolean | text | date_range
    edit: { type, options } | null  // text | number | date | select | toggle
  }]
  defaults: {
    sorts: { column, direction }[]
    filters: Record<string, FilterValue>
    per_page: number
  }
  state: {
    search, sort, direction, per_page, page,
    filters: Record<string, string | string[] | { from?: string, to?: string }>,
    sorts: { column, direction }[],  // all keys; sort/direction mirror the first
    column_search: Record<string, string>,
    cursor: string
  }
}
```

Fields are additive within a major version. TypeScript types are exported from every entry point (see [JavaScript exports](#javascript-exports)).

## JavaScript exports

Three entry points: `@anil-labs/inertia-datatable/core` (no framework), `/vue` and `/react`; plus `@anil-labs/inertia-datatable/style.css`.

| Export                                                                                                                                                                                                                                                                                                                   | Entry                     | Purpose                                                                                                                                                                                                                                                     |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DataTable`                                                                                                                                                                                                                                                                                                              | `/vue`, `/react`          | The composed table. Props and slots/render props: [Components](guide/components.md)                                                                                                                                                                         |
| `useDataTable(table, options)`                                                                                                                                                                                                                                                                                           | `/vue`, `/react`          | Headless state and actions: [Headless usage](guide/headless.md)                                                                                                                                                                                             |
| `SearchBox`, `FiltersSheet`, `Filters`, `Sheet`, `ClearButton`, `ColumnPicker`, `ColumnFilter`, `ExportLink`, `BulkBar`, `Summary`, `PageSize`, `Pagination`, `InfiniteSentinel`, `LoadMore`, `EditableCell`, `ExpandToggle`, `RowMenu`, `RowHandle`, `ColumnGrip`, `ReorderNotice`, `LiveStatus`, `DefaultCell`, `Icon` | `/vue`, `/react`          | Building blocks the table is made of                                                                                                                                                                                                                        |
| `DataTableController`                                                                                                                                                                                                                                                                                                    | `/core`                   | The framework-neutral controller behind the hooks                                                                                                                                                                                                           |
| `browserStorage`, `memoryStorage`                                                                                                                                                                                                                                                                                        | `/core`, `/vue`, `/react` | Column-visibility storage adapters                                                                                                                                                                                                                          |
| `buildVisitUrl`, `buildExportUrl`, `currentSorts`, `currentValues`, `formatSorts`, `serializeQuery`, `DEFAULT_KEYS`                                                                                                                                                                                                      | `/core`                   | Query-string helpers that honor the payload's key names                                                                                                                                                                                                     |
| `pageControls`, `columnStyle`, `visibleColumns`, `getCellValue`, `displayValue`, `describeCell`, `safeHref`, `describeSummary`                                                                                                                                                                                           | `/core`                   | Pagination and cell helpers. `pageControls(meta)` returns a `PageControls` (`mode`, `canPrevious`, `canNext`, `previous` and `next` targets, `current`, `last`, `total`); `describeSummary(snapshot, t, selectable)` is the footer text both adapters share |
| `defaultMessages`, `resolveMessages`, `createTranslator`, `formatMessage`                                                                                                                                                                                                                                                | `/core`                   | i18n                                                                                                                                                                                                                                                        |
| `defaultClasses`, `createClassResolver`                                                                                                                                                                                                                                                                                  | `/core`                   | Class names                                                                                                                                                                                                                                                 |
| `colorVariables`, `themeAttribute`                                                                                                                                                                                                                                                                                       | `/core`                   | The `colors` and `theme` props as CSS variables and the `data-idt-theme` attribute                                                                                                                                                                          |
| `icons`, `focusableIn`, `trapTab`                                                                                                                                                                                                                                                                                        | `/core`                   | Icon path data and the focus helpers the sheet uses                                                                                                                                                                                                         |
| `cellId`, `isCellEditable`, `coerceEditValue`, `defaultEditSender`, `EditError`                                                                                                                                                                                                                                          | `/core`                   | Cell editing: ids, lock check, wire coercion, default saver and its error type                                                                                                                                                                              |
| `moveRelative`, `defaultReorderSender`, `beginPointerDrag`, `indexAtPoint`, `handleMoveKey`, `isRtl`, `describeReorder`                                                                                                                                                                                                  | `/core`                   | Row and column reordering: list move, default saver, pointer and keyboard handling, announcements                                                                                                                                                           |
| `toggleKey`, `addKeys`, `removeKeys`, `pageSelection`, `toggleMultiValue`, `updateRangeBound`, `rangeOf`, `listOf`                                                                                                                                                                                                       | `/core`                   | Selection and filter helpers                                                                                                                                                                                                                                |

Types (all entries): `DataTablePayload<Row>`, `DataTableMeta`, `DataTableKeys`, `DataTableDefaults`, `DataTableColumn`, `DataTableFilter`, `DataTableState`, `DataTableSort`, `FilterValue`, `FilterOption`, `RowMenuItem`, `DataTableProps`, `DataTableBehavior`, `DataTableUiOptions`, `DataTableSnapshot`, `DataTableMessages`, `DataTableClassNames`, `DataTableColors`, `NavigateOptions`, `Navigator`, `ReorderSender`, `ReorderRequest`, `MovePosition`, `RowMove`, `ColumnMove`, `ReorderState`, `EditSender`, `EditRequest`, `EditResponse`, `EditState`, `PreferenceStorage`, `RowKey`, `ControllerOptions` (what `new DataTableController(payload, options)` accepts: the behavior options plus `navigate`), `PageControls`, `PageTarget`, `MessageParams` (values for message placeholders), `Translator`, `ClassResolver` (what `createClassResolver` returns), `MoveKeyHandlers` (the keyboard handlers `handleMoveKey` drives). `Row` may be a `type` or an `interface`.

## Contracts

`Contracts\Filter`: see [Filtering](guide/filtering.md#writing-your-own). `Contracts\TableDefinition` (`query()`, `columns()`) and `Contracts\ConfiguresTable` (`configure(DataTable)`): see [Customizing](guide/customizing-data.md).

`Export\ExportTooLargeException` (HTTP 422) is thrown by `export()` for oversized exports.

Everything under `State\`, `Query\`, `Config\` and `Support\` is internal (`@internal`) and may change in any release.
