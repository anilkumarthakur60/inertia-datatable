# Troubleshooting

## The table ignores something in the URL

The server never errors on unrecognized or invalid request state; it falls back to a safe value. So "nothing happened" usually means the value was rejected:

| You sent                                                              | What happens                                                    |
| --------------------------------------------------------------------- | --------------------------------------------------------------- |
| A filter value that is not one of the declared options                | The filter is dropped (the rest of the table still works)       |
| `sort=` a column that is not declared `sortable()`                    | The sort is dropped                                             |
| `per_page=` a value that is not in `perPageOptions()`                 | The default page size is used                                   |
| `page=` past the last page                                            | Clamped to the last page (length mode) or page 1 (simple mode)  |
| A search longer than `maxSearchLength()`                              | Cut to that length                                              |
| More sort keys than `maxSorts()`, or more filters than `maxFilters()` | The extras are ignored, so a crafted URL cannot widen the query |

Check the payload's `state`: it shows exactly what the server applied. If `state` differs from the URL, the URL value was rejected.

## Two tables on one page interfere (or a table ignores `?q=`)

When a table has a `name()`, every key is prefixed: `users_q`, `users_sort`, `users_page`. A plain `?q=ann` will not reach a named table. Read the effective names from the payload's `keys`; the built-in components and `useDataTable` already do. If you build URLs by hand, use `buildVisitUrl(table, …)` from `@anil-labs/inertia-datatable/core`.

## An exception when defining columns

These are thrown while you build the table (not from user input), and the message names the column:

| Message                                                                                               | Cause and fix                                                                                                                      |
| ----------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `Duplicate data table column [x]`                                                                     | Two columns share a name. Names must be unique                                                                                     |
| `Computed column [x] cannot use database-backed search, sort or filters`                              | `computed()` columns have no database column. Use `filterUsing()`, `sortUsing()`, or a real column with `value()`                  |
| `Relationship column [x] needs sortUsing() to be sortable`                                            | A dotted column (`team.name`) cannot be sorted by plain `sortable()`; supply `sortUsing()`                                         |
| `Invalid data table column [x]`                                                                       | Names are plain or dotted identifiers                                                                                              |
| `The page-size options must include the default`                                                      | `perPageOptions([10, 25], default: 50)`: the default must be in the list                                                           |
| `Invalid data table name [x]`                                                                         | Table names are letters, digits and underscores, starting with a letter                                                            |
| `Data table query-string keys must be unique`                                                         | Two entries in `keys()` or the config map to the same name                                                                         |
| `A table definition must implement …TableDefinition`                                                  | `DataTable::from()` needs a class implementing `Contracts\TableDefinition`                                                         |
| `The default sort [x] references a column that is not sortable, is duplicated, or exceeds maxSorts()` | Thrown by `resolve()` for `defaultSort()`: every key in it must be a declared `sortable()` column, no repeats, within `maxSorts()` |
| `A mapRows() callback must return an array`                                                           | Return the (modified) array from the callback                                                                                      |

## CSV export problems

- **`Mark at least one column exportable() before calling export()`**: export is opt-in per column.
- **HTTP 422 "The export contains N rows, which exceeds the limit"**: narrow the filters, or raise `maxExportRows()` (default 50,000) knowing the whole result is streamed.
- **A cell shows `'=SUM(...)`** with a leading quote: intentional. Text starting with `=`, `+`, `-`, `@`, a tab or carriage return is prefixed so spreadsheets do not run it as a formula.
- **A column is empty in the CSV**: hidden model attributes export as empty unless you provide the value with `exportUsing()`.
- **The export has more rows than the page shows**: expected. The link carries the current search, sort and filters but not the page: an export covers the whole filtered result.

## Editing problems

- **A cell cannot be edited**: it must be a plain database column on the table's own model. `computed()`, dotted relation columns and unmarked columns cannot be edited. Call `editable()`, `toggleable()` or `editableSelect()` and call `editable()` on the table with the save route.
- **A save returns 404**: the edited row is outside the base query used by `update()`. Rebuild the same authorized, tenant-scoped table/query as the page route.
- **A save returns 403**: `editableWhen()` rejected the row. Return `true` only for models the current user may change.
- **A save returns 422**: the column is not editable or `editRules()` rejected the value.
- **A custom cell renderer is not editable**: the built-in editor is skipped for custom markup. Call `actions.editCell(key, column, value)` explicitly.

## Reordering problems

- **The row handles are dimmed**: sorting must be ascending by the exact reorder position column. Add `defaultSort('position')` or click that column header.
- **A move returns 404**: both the moved row and drop target must be visible to the table's base query.
- **A move returns 422**: position-column values must be unique integers within the base-query scope, and `{ id, target, position }` must identify two different rows.
- **A moved row lands in the wrong place**: with filters or search, hidden rows retain their relative positions. Use a larger page size or infinite loading to include the destination.

## Cursor pagination problems

- **The cursor loops or restarts**: use deterministic sorting on a real sortable column and retain the primary-key tie-breaker.
- **Next/previous cursors are missing**: inspect `meta.next_cursor` and `meta.prev_cursor`; treat both as opaque strings.
- **A cursor sort callback is rejected**: custom subquery ordering is not supported for keyset pagination. Use `sortable()` or switch to `length`/`simple` pagination.

## Styling

- **The table has no styling**: import the stylesheet once: `import '@anil-labs/inertia-datatable/style.css'`. With `unstyled`, no default classes exist, by design.
- **Dark mode does not match my app**: by default the table follows your app (`.dark` or `data-theme="dark"` on an ancestor, usually `<html>`). If your app marks dark mode differently, pass `theme="dark"`/`"light"` yourself, or `theme="system"` to follow the operating system. You can also override the `--idt-*` variables. See [Components and theming](components.md).
- **The row handles are dimmed**: rows can only be reordered while the table is sorted by the position column, ascending. Click that column's header, or add `defaultSort('position')`.
- **Dropping a row fails with an alert**: open the browser's network tab. 419 is a missing CSRF token (the default saver reads the `XSRF-TOKEN` cookie; pass `sendReorder` for token-based APIs), 404 means a row is outside the base query the reorder route builds (it must match the table route), 422 usually means a row has no integer `position`.
- **Rows jump back after a reorder**: positions are not unique within the scope (for example two rows at position 3), so the saved order is ambiguous. Renumber them once, then keep positions unique.
- **Infinite scrolling loads every page at once**: the end marker is always visible, so each load immediately asks for the next. It happens when the table is short and the page is tall (it stops once the screen is full), or when `maxHeight` is set on a container that has no height limit of its own. Pass `maxHeight` to the table, and check that no ancestor stretches it (for example a flex child without `min-height: 0`).
- **Infinite scrolling restarts at the top after Back or reload**: by design, the address bar does not change while scrolling, so only the first page is remembered.
- **The filter sheet is cut off, or not full-height**: the sheet is `position: fixed` inside the table's root. If an ancestor has a CSS `transform`, `filter` or `perspective`, the sheet is positioned against that ancestor. Move the table out of it, or remove the transform from that wrapper.
- **The sheet appears behind my header or modal**: its `z-index` is 50. Raise it with `.idt__sheet-root { z-index: 1000; }`.
- **My `classNames` has no effect**: keys are region names (`table`, `headerCell`, `button`, …); an unknown key is ignored. The list is `defaultClasses` in `@anil-labs/inertia-datatable/core`.

## Behavior in the browser

- **Selection disappears when I change page or filter**: by default selection is uncontrolled and keeps only rows still on the page. To keep a selection across pages, control it: `selected` + `onSelectionChange` (React) or `v-model:selected` (Vue), and store the ids yourself.
- **Hidden columns reappear after reload**: column visibility is in memory unless you pass `storage`, for example `browserStorage('local')`.
- **Typing in the search box is slow to apply**: search waits `debounce` ms (300 by default) after the last keystroke; press Enter to apply immediately.
- **Typing is overwritten when the page updates**: the local text is only replaced when the server's value for that field actually changed. Changing the component's `key` remounts it and resets all local state, so avoid that.
- **A link column shows plain text**: links render only for `http(s):`, `mailto:`, `tel:` and relative URLs. Anything else, including `javascript:`, is shown as text on purpose.

## TypeScript

- **Entries resolve under `moduleResolution: bundler` and `NodeNext`** (checked with `skipLibCheck` off). The package is ESM-only: `require('@anil-labs/inertia-datatable/vue')` is not supported.
- **Row types**: both `type` aliases and `interface`s work for `DataTablePayload<Row>`.
- **Filter controls**: `filterUsing()` filters report the type `select` and render as a dropdown over their allow-listed options. A custom `Filter` class that returns some other `type()` string has no built-in control: it is still in `state.columns`, so render your own and call `actions.setFilter(column, value)`.

## Developing against a local copy of the package (symlink / `link:` / path repository)

When the package is symlinked into an app, the bundler resolves its imports from the package's real folder, which has its own copy of `react` or `vue` (from its dev dependencies). A production build can then contain **two copies of React**, which fails at runtime with "Invalid hook call". (In the Vite dev server the optimizer hides this; it shows up in `vite build`.) Tell Vite to use one copy:

```ts
// vite.config.ts of the app
export default defineConfig({
    resolve: { dedupe: ['react', 'react-dom', 'vue'] },
    // ...
})
```

This was reproduced with a linked package and fixed by `dedupe`. A normal registry install does not nest these packages and is not affected. Also remember to rebuild the package (`pnpm build`) after changes: apps consume `dist/`, not `src/`.
