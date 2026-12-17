# Filtering

A filter is declared on a column. The server validates the request value with the filter's `normalize()` before anything touches the query; invalid values are dropped and never appear in `state.filters`. Values are always bound parameters.

```php
Column::make('status')->filterable(['active' => 'Active', 'pending' => 'Pending']);   // select
Column::make('status')->multiFilter(['active' => 'Active', 'pending' => 'Pending']);  // multi-select
Column::make('is_vip')->booleanFilter('Yes', 'No');
Column::make('name')->textFilter('starts_with', maxLength: 50);
Column::make('created_at')->dateRangeFilter();
Column::make('email')->filterUsing(['gmail' => 'Gmail'], fn ($query, $value, $column) => $query->where('email', 'like', '%@gmail.com'));
Column::make('x')->filter(new MyFilter());   // any Contracts\Filter
```

| Filter                | URL                                                                       | Normalized state value                    | Notes                                                                                                                                              |
| --------------------- | ------------------------------------------------------------------------- | ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `filterable` (select) | `filters[status]=active`                                                  | `"active"`                                | Value must be one of the options.                                                                                                                  |
| `multiFilter`         | `filters[status][]=active&filters[status][]=pending`                      | `["active","pending"]`                    | Unknown values removed; duplicates removed; a single scalar is accepted. `IN` query.                                                               |
| `booleanFilter`       | `filters[is_vip]=1`                                                       | `"1"` or `"0"`                            | Accepts `1/0`, `true/false`, `yes/no`, `on/off`. Anything else is dropped.                                                                         |
| `textFilter`          | `filters[name]=Ann`                                                       | `"Ann"`                                   | Match mode (`contains`, `starts_with`, `equals`) is fixed on the server. Trimmed, truncated to `maxLength` (default 100). `%` and `_` are escaped. |
| `dateRangeFilter`     | `filters[created_at][from]=2026-01-01&filters[created_at][to]=2026-01-31` | `{"from":"2026-01-01","to":"2026-01-31"}` | Strict `Y-m-d`. Either bound is optional. Reversed bounds are swapped. Inclusive (`whereDate`).                                                    |
| `filterUsing`         | `filters[email]=gmail`                                                    | `"gmail"`                                 | Your closure only runs for a value in your option list.                                                                                            |

## In the interface

Every filterable column gets a funnel button in its header that opens that column's own control. A dot marks an active filter.

![A column filter popover open from the Status header funnel](/screenshots/column-filter.png)

The Filters button opens a side sheet with every filter at once. Changes apply immediately.

![The filters side sheet with a text filter, category checkboxes, status and featured selects and a date range](/screenshots/filters-sheet.png)

## Limits

- `DataTable::maxFilters(int)` caps how many filters are applied from one request (default 20).
- Filters on columns that did not declare one are ignored.
- Arrays or nested values sent to a scalar filter are ignored.

## Relationship filters

Declare a filter on a dotted column (`Column::make('team.name')->filterable([...])`). The constraint runs through `whereHas`. Because you declare it, relationship filtering is opt-in.

## Writing your own

Implement `Anil\InertiaDataTable\Contracts\Filter`:

```php
interface Filter {
    public function type(): string;                                  // adapter control hint
    public function normalize(mixed $value): string|array|null;      // null drops the filter
    public function apply(Builder $query, string $column, string|array $value): void;
    public function toArray(): array;                                // payload; must include "type"
}
```

Rules your filter must follow: read request input only in `normalize()`; `apply()` receives only normalized output and `$column`, a validated column path you declared; never interpolate values or the column into raw SQL (use bound values and the grammar's `wrap()`); keep no state between requests.
