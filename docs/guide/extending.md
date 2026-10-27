# Extending

Extension points that exist today, and exactly what each receives.

| Extension point                                                          | Use for                                                          | Receives                                                               |
| ------------------------------------------------------------------------ | ---------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `Contracts\Filter` + `Column::filter()`                                  | A new kind of filter                                             | Only its own normalized value                                          |
| `Column::filterUsing($options, $closure)`                                | One-off filter logic                                             | `($query, $validatedOption, $column)`                                  |
| `Column::sortUsing($closure)`                                            | Relationship/computed ordering                                   | `($query, 'asc'\|'desc')`                                              |
| `tapQuery`, `mapRows`, `rows`, `onlyDeclaredColumns`, `extra`            | Query, row and payload customization                             | See [Customizing](customizing-data.md)                                 |
| `Column::value()` / `computed()` / `meta()` / `type()`                   | Display values and renderer hints                                | See [Columns](columns.md)                                              |
| `TableDefinition` / `ConfiguresTable`                                    | Reusable table classes                                           | See [Customizing](customizing-data.md)                                 |
| Macros on `Column` and `DataTable`                                       | Project-wide shortcuts                                           | Registered at boot                                                     |
| `Column::exportable()` / `exportUsing()`                                 | CSV export columns and cell formatting                           | See [CSV export](export.md)                                            |
| Base query                                                               | Scopes, joins, eager loads, default ordering, tenant constraints | You write it; it is cloned, never mutated                              |
| `resolve($request)`                                                      | Non-default request source (tests, exports)                      | Any `Illuminate\Http\Request`                                          |
| Config file / `keys()` / `name()`                                        | Defaults, URL conventions, several tables per page               | See [Configuration](configuration.md)                                  |
| Slots, render props, `messages`, CSS variables, `classNames`, `unstyled` | Change cells, rows, text, look and feel                          | See [Components and theming](components.md)                            |
| `useDataTable` / `DataTableController`                                   | Your own markup, selection, column visibility, custom navigation | See [Headless usage](headless.md)                                      |
| Payload                                                                  | Build your own UI                                                | The documented JSON payload (see [API reference](../api-reference.md)) |

## Building your own controls

The payload contains everything a client needs: `columns[].filter` (type and options), `state` (validated, normalized), and `meta`. To change state, issue an Inertia visit to `meta.path` with the query keys from the API reference. The server re-validates every visit.

## Not available extension points

Query Builder (`DB::table()`) sources are not currently supported. A table source must be an Eloquent `Builder` or an accepted Eloquent `HasOneOrMany` relation. Keep application-owned UI and mutations outside the package's server query contract; use the payload and public hooks rather than changing internal `State\`, `Query\`, `Support\` or `Config\` classes.
