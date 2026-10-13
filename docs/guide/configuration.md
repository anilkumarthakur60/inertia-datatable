# Configuration

Every default can be set globally in config and overridden per table. The package works with no config published; built-in defaults apply.

## Publish the config

The service provider is auto-discovered. To customize defaults:

```bash
php artisan vendor:publish --tag=inertia-datatable-config
```

```php
// config/inertia-datatable.php
return [
    'per_page_options' => [10, 25, 50, 100],
    'default_per_page' => 10,
    'max_search_length' => 200,
    'max_filters' => 20,
    'max_sorts' => 3,
    'pagination' => 'length',          // length | simple | cursor
    'export' => ['max_rows' => 50000, 'chunk_size' => 500, 'bom' => true],   // see CSV export
    'keys' => [ 'search' => 'q', 'sort' => 'sort', /* ... */ ],
];
```

Invalid configuration throws `InvalidArgumentException` when a table is created (for example `default_per_page` not in `per_page_options`, a non-positive limit, an unknown pagination mode, or duplicate keys). It is never silently replaced by a default.

Settings are read when `DataTable::make()` runs, not stored statically, so they are safe under Octane and per-request config changes.

## Per-table overrides

```php
DataTable::make($query)
    ->columns([...])
    ->perPageOptions([5, 20], default: 5)
    ->maxSearchLength(100)
    ->maxFilters(5)
    ->maxSorts(2)
    ->paginationMode('simple')
    ->maxExportRows(10_000)
    ->resolve();
```

## Multiple tables on one page

Give each table a name. Every query-string key is prefixed with `{name}_`, so the tables keep independent search, sort, filters and pagination:

```php
'users'  => DataTable::make(User::query())->name('users')->columns([...])->resolve(),
'orders' => DataTable::make(Order::query())->name('orders')->columns([...])->resolve(),
```

`/dashboard?users_q=ann&users_page=2&orders_sort=-total`

Names must start with a letter and contain only letters, digits and underscores. The built-in Vue and React components read the key names from the payload (`keys`) and preserve other tables' parameters when navigating.

## Custom key names

```php
->keys(['search' => 'search', 'per_page' => 'limit'])
```

Logical names: `search`, `sort`, `direction`, `filters`, `page`, `per_page`, `column_search`, `cursor`. Keys must be plain identifiers (`[A-Za-z][A-Za-z0-9_]*`) and unique after prefixing. Unknown logical names throw. The payload's `keys` field always reports the effective names.

## Default state

```php
->defaultSort('-created_at,name')            // same syntax as the URL
->defaultFilters(['status' => 'active'])     // same shape as the filter's request value
```

Defaults apply **per key, when the request does not carry that key at all**. A key that is present but empty means "none": `?sort=&filters=` clears the default sort and filters. The built-in adapters send those explicit empties when a user clears a default, and omit values equal to the defaults to keep URLs short.

Defaults are validated when the table resolves: a default sort on a column that is not sortable, or a default filter value its filter rejects, throws instead of being ignored. The payload reports them as `defaults` so a client can offer an accurate reset.

## Pagination modes

| Mode               | Query                                   | `meta`                                                                       |
| ------------------ | --------------------------------------- | ---------------------------------------------------------------------------- |
| `length` (default) | `COUNT` + page query                    | `current_page`, `last_page`, `total`, `from`, `to`, `has_more`               |
| `simple`           | page query only (fetches one extra row) | `current_page`, `from`, `to`, `has_more`; `last_page` and `total` are `null` |
| `cursor`           | keyset, no offset, no `COUNT`           | `next_cursor`, `prev_cursor`, `has_more`; page numbers and totals are `null` |

Every mode includes `mode`, `per_page`, `path`. Behavior at the edges:

- `length`: a page past the end is clamped to the last page.
- `simple`: a page past the end falls back to page 1.
- `cursor`: an undecodable or oversized (over 1000 characters) cursor starts from the beginning.

Cursor pagination needs a deterministic ordering over real columns. It works with `sortable()` columns and the primary-key tie-breaker; `sortUsing()` callbacks that order by a subquery are not supported in cursor mode (Laravel limitation).
