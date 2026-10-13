# Sorting and search

## Sorting

```php
Column::make('name')->sortable();
```

| URL                   | Meaning                                |
| --------------------- | -------------------------------------- |
| `?sort=name`          | Ascending                              |
| `?sort=name&dir=desc` | Descending (single key, original form) |
| `?sort=name,-email`   | name ascending, then email descending  |

- Only declared sortable columns are accepted. Unknown or unlisted keys are dropped.
- Duplicates are removed. At most `DataTable::maxSorts(int)` keys are used (default 3).
- A primary-key tie-breaker is always appended, so pagination is stable.
- Without a request sort, the base query's own ordering is kept and the primary key is appended.
- `state.sort` / `state.direction` mirror the first key; `state.sorts` lists all keys.

### Relationship or computed sorts

`sortable()` on a dotted column throws. Provide the ordering yourself:

```php
Column::make('team.name')->sortUsing(fn ($query, $direction) => $query->orderBy(
    Team::select('name')->whereColumn('teams.id', 'users.team_id'),
    $direction,
));
```

The callback receives only a validated `'asc'|'desc'`. It must not read request input.

## Global search

```php
Column::make('name')->searchable();
Column::make('team.name')->searchable();   // searched through whereHas
```

`?q=ann` matches any searchable column (OR). Search is a bound `LIKE` with `%`, `_` and the escape character escaped, so user input is a literal substring. Matching ignores case on every database (PostgreSQL uses `ILIKE` on a text cast, so it also works on number columns). Input is trimmed and truncated to `DataTable::maxSearchLength()` (default 200). Array values are ignored.

## Per-column search

```php
Column::make('name')->columnSearchable();
```

`?column_search[name]=ann` searches that column only. Entries are combined with AND, and with global search. Columns that did not opt in are ignored.

## Pagination

`?page=` and `?per_page=` with `perPageOptions([...], default: n)`. A `per_page` outside the configured options falls back to the default. A page beyond the last page is clamped to the last page, and an empty dataset returns page 1 with an empty `data` array.
