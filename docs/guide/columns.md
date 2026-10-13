# Columns

```php
Column::make('name')                 // attribute name
Column::make('team.name')            // relationship path (dotted)
Column::make('full_name')->computed(fn (User $u) => $u->first.' '.$u->last)   // no database column
```

Names must be plain identifiers or dotted identifier paths (`[A-Za-z_][A-Za-z0-9_]*` per segment). Anything else, including spaces, quotes or SQL fragments, throws `InvalidArgumentException` at declaration time. Duplicate column names also throw.

## Capabilities

Nothing is allowed by default. A column is only searchable, sortable or filterable when you say so.

| Method                                          | Effect                                                                                     |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `searchable()`                                  | Included in global search (`q`).                                                           |
| `columnSearchable()`                            | May be searched alone via `column_search[name]`.                                           |
| `sortable()`                                    | May be used in `sort`. Throws for dotted columns; use `sortUsing()`.                       |
| `sortUsing(Closure)`                            | Sortable through your own ordering logic. See [Sorting and search](sorting-and-search.md). |
| `filterable($options)` and other filter methods | See [Filtering](filtering.md).                                                             |

## Presentation

| Method                            | Payload field | Notes                                                                                                                                                                                                                      |
| --------------------------------- | ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `label(string\|Closure)`          | `label`       | Default: last path segment, title-cased (`created_at` -> `Created At`).                                                                                                                                                    |
| `description(string\|Closure)`    | `description` | Shown as the header tooltip by the built-in components.                                                                                                                                                                    |
| `type(string)`                    | `type`        | `text` (default), `number`, `date`, `datetime`, `boolean`, `badge`, `link`, or your own lowercase identifier such as `currency`. The built-in components format supported types and treat unknown lowercase types as text. |
| `align('start'\|'center'\|'end')` | `align`       | Logical values, so RTL layouts work.                                                                                                                                                                                       |
| `width(string)`                   | `width`       | `8rem`, `120px`, `20%`, `12ch`. Anything else throws.                                                                                                                                                                      |
| `hidden()`                        | `hidden`      | Hidden by default. The data is still in every row. The built-in column picker can reveal hidden columns.                                                                                                                   |
| `meta(array)`                     | `meta`        | Your own data, passed through to renderers. Scalars, null and arrays only.                                                                                                                                                 |

Labels, descriptions and filter option labels can be literals, translation keys, or closures. Strings are passed through Laravel's translator **when the table resolves**, so the request's locale applies; a string with no translation is shown as written.

```php
Column::make('status')->label('users.status')->filterable(['active' => 'users.active']);
```

## Values

```php
Column::make('name')->value(fn (User $user) => strtoupper($user->name));
```

`value()` replaces the displayed value for a column that maps to a real attribute. The result is written to the row under the column's name; search, sort and filters still use the real database column.

### Computed columns

```php
Column::make('badge')->computed(fn (User $user) => $user->isVip() ? 'VIP' : '');
```

A computed column has no database column behind it, so database-backed capabilities are **refused** (they throw at declaration time, in either call order): `searchable()`, `columnSearchable()`, `sortable()`, `filterable()`, `multiFilter()`, `booleanFilter()`, `textFilter()`, `dateRangeFilter()`. What you can add is explicit and safe: `sortUsing()`, `filterUsing()`, or a custom `Filter`.

## Relationship columns

A dotted column such as `team.name`:

- eager-loads the relation once (`with('team')`), deduplicated across columns, so there is no N+1;
- searches and filters through `whereHas`;
- can only be sorted via `sortUsing()`.

Use `with()` when a column's value needs a relation without a dotted name, or to narrow what is loaded:

```php
Column::make('team.name')->with(['team' => fn ($q) => $q->select('id', 'name')]);
Column::make('roles_label')->computed(fn ($u) => $u->roles->pluck('name')->join(', '))->with('roles');
```

Each relation is loaded exactly once even when several columns mention it; a constraint closure wins over a bare load. The relation is serialized with the row using the related model's visibility rules; see [Security](security.md).

## Declared as data

```json
{
    "key": "status",
    "label": "Status",
    "description": null,
    "type": "text",
    "align": "start",
    "width": null,
    "hidden": false,
    "meta": {},
    "searchable": false,
    "column_searchable": false,
    "sortable": false,
    "filterable": true,
    "options": [{ "value": "active", "label": "Active" }],
    "filter": { "type": "select", "options": [{ "value": "active", "label": "Active" }] }
}
```

## Macros

`Column` and `DataTable` are macroable. Register macros once at boot (they are global to the process):

```php
Column::macro('money', fn () => $this->type('currency')->align('end'));

Column::make('total')->money();
```
