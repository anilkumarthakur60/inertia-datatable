# Security

## You own authorization and tenancy

The query you pass to `DataTable::make()` is the boundary. The package never widens it; it only adds constraints on top of a clone.

```php
DataTable::make(
    Invoice::query()
        ->where('tenant_id', tenant()->id)
        ->whereIn('team_id', $request->user()->teamIds())
)
```

Protect the route with your normal authentication and authorization (middleware, policies). Selection, row actions and bulk operations in your UI do not imply authorization; re-check on every mutation.

## What the package validates

All request state is untrusted. It is reduced to values permitted by your declarations:

| Input                | Rule                                                                                                 |
| -------------------- | ---------------------------------------------------------------------------------------------------- |
| `sort`               | Must be a declared sortable column; direction is `asc` or `desc` only; at most `maxSorts` keys       |
| `q`, `column_search` | Strings only, trimmed, truncated to `maxSearchLength`; bound and LIKE-escaped; only declared columns |
| `filters`            | Per-filter `normalize()` against your options/format; at most `maxFilters` applied                   |
| `per_page`           | Must be one of your options                                                                          |
| `page`               | Positive integer, clamped to the last page                                                           |

Column names are validated at declaration time (identifier characters only). Identifiers reaching SQL come from your declarations; request values only ever become bound parameters. Any raw SQL (the `LIKE ... ESCAPE` expression) is built from a grammar-wrapped, validated identifier plus a bound pattern.

## Serialization

Rows are serialized with `Model::toArray()`, so `$hidden`, `$visible` and attribute casts are respected. Hidden attributes are not sent.

> **Eager-loaded relations are serialized with their visible attributes.** A column like `team.name` loads the whole `team` model into the row. If the related model has sensitive visible attributes, hide them on the model (`$hidden`) or narrow the row with `onlyDeclaredColumns()` (sends only declared columns, so `team.name` sends just the name), or constrain the load with `Column::with(['team' => fn ($q) => $q->select('id', 'name')])`.

## Custom callbacks

`filterUsing`, `sortUsing`, `tapQuery`, `mapRows`, `value`/`computed` resolvers and custom `Filter` classes run your code.

- `filterUsing` receives only a value from your option allow-list.
- `sortUsing` receives only `'asc'` or `'desc'`.
- A custom `Filter` receives only the output of its own `normalize()`.
- `tapQuery` receives the builder and the validated state array.
- `mapRows`, `value()` and `computed()` receive a row/model, never request input.
- `rows()` replaces `toArray()` and is your responsibility; prefer `onlyDeclaredColumns()`.

Computed columns refuse database-backed search, sort and filters, so a column without a real database column can never reach a SQL identifier.

Do not concatenate any of these into raw SQL.

## Exports

CSV export is opt-in per column (`exportable()`), uses the same base query and validated state as the table, streams in chunks, refuses results over `maxExportRows()` before sending output, and neutralizes spreadsheet formulas. The export route is yours to protect: apply authentication, authorization and tenant scoping exactly as for the table route, plus an export-specific permission if exports are more sensitive than viewing. The file name is never taken from the request. See [CSV export](export.md).

## Reporting vulnerabilities

See the project's [security policy](https://github.com/anilkumarthakur60/inertia-datatable/blob/main/SECURITY.md).
