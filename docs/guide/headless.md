# Headless usage and behavior options

The client is layered so you can stop at whichever level fits:

| Level           | Import                                 | What you get                                                     |
| --------------- | -------------------------------------- | ---------------------------------------------------------------- |
| Core controller | `@anil-labs/inertia-datatable/core`    | Framework-neutral state machine; any framework, tests, Storybook |
| Headless hook   | `useDataTable` from `/vue` or `/react` | State and actions, no markup                                     |
| Composed table  | `DataTable` from `/vue` or `/react`    | The built-in table, itself made from the hook                    |

Importing one adapter never loads the other framework: the Vue entry depends only on `vue` and `@inertiajs/vue3`, the React entry only on `react` and `@inertiajs/react`, and the core on nothing.

## Using the hook

```tsx
// React
import { useDataTable } from '@anil-labs/inertia-datatable/react'

export default function Users({ users }) {
    const { state, actions } = useDataTable(users, { rowKey: 'id' })

    return (
        <>
            <input value={state.search} onChange={(e) => actions.setSearch(e.target.value)} />
            <table>
                <tbody>
                    {state.rows.map((row) => (
                        <tr key={actions.getRowKey(row)}>
                            <td>
                                <input
                                    type="checkbox"
                                    checked={actions.isSelected(row.id)}
                                    onChange={() => actions.toggleRow(row.id)}
                                />
                            </td>
                            {state.visibleColumns.map((column) => (
                                <td key={column.key}>{String(row[column.key])}</td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
            <button disabled={!state.pages.canNext} onClick={() => actions.goTo(state.pages.next)}>
                Next
            </button>
        </>
    )
}
```

```vue
<!-- Vue -->
<script setup lang="ts">
import { useDataTable } from '@anil-labs/inertia-datatable/vue'
const props = defineProps<{ users: DataTablePayload }>()
const { state, actions } = useDataTable(() => props.users, { rowKey: 'id' })
</script>

<template>
    <input :value="state.search" @input="actions.setSearch(($event.target as HTMLInputElement).value)" />
    <button :disabled="!state.pages.canNext" @click="actions.goTo(state.pages.next)">Next</button>
</template>
```

In Vue, `state` is a `ShallowRef` (use `state.value` in script) and the table and options arguments may be refs or getters. In React, `state` is a plain snapshot that changes identity whenever something changes.

## State

`state` is a snapshot, stable until something changes:

| Field                                                       | Meaning                                                                                                                                                                                                                 |
| ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `table`, `rows`, `columns`                                  | The server payload, its rows and all columns                                                                                                                                                                            |
| `visibleColumns`, `columnVisibility`                        | Columns the user currently sees: the server's `hidden` defaults plus the user's choices                                                                                                                                 |
| `search`, `filters`, `columnSearch`                         | Local input. `search` can be ahead of the server value while the debounce is pending                                                                                                                                    |
| `sorts`                                                     | Active sort keys, in priority order                                                                                                                                                                                     |
| `loading`                                                   | A navigation started by this table is in flight                                                                                                                                                                         |
| `selected`, `rowKeys`, `pageSelection`                      | Selected row keys, the keys on this page, and `'none' \| 'some' \| 'all'` for a header checkbox                                                                                                                         |
| `pages`                                                     | Previous/next behavior for every pagination mode: `canPrevious`, `canNext`, `previous`, `next`, `current`, `last`, `total`                                                                                              |
| `reorder`, `columnMove`, `columnOrder`, `columnsCustomized` | Row-move state (`available`, `enabled`, `move`, `saving`, `failed`, `event`); a column being moved; the saved order; whether there is anything to reset. `columns` and `visibleColumns` are already in the user's order |
| `infinite`, `loadingMore`                                   | `infinite` option is on; a `loadMore()` request is in flight. With `infinite`, `rows`, `rowKeys` and the selection helpers cover every loaded page                                                                      |
| `isDefault`                                                 | The server-applied state equals the server defaults (nothing to reset)                                                                                                                                                  |

## Actions

| Action                                                                                                                             | Behavior                                                                                                                                                             |
| ---------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `setSearch(text)`                                                                                                                  | Updates the input now, navigates after the debounce                                                                                                                  |
| `flushSearch()`                                                                                                                    | Navigate immediately (for example on Enter)                                                                                                                          |
| `setFilter(column, value \| null)`                                                                                                 | Set or clear a filter. Text filters wait for the debounce; other types navigate immediately. `null`, `''`, `[]` and an empty range clear it                          |
| `startMove(key)`, `moveTo(i)`, `moveBy(d)`, `commitMove()`, `cancelMove()`                                                         | Row reordering: pick up, choose the slot, drop or cancel. Only when `state.reorder.enabled` ([details](reordering.md))                                               |
| `startColumnMove(key)`, `moveColumnTo(i)`, `moveColumnBy(d)`, `commitColumnMove()`, `cancelColumnMove()`, `moveColumn(key, delta)` | Column order; saved with column visibility when `storage` is set                                                                                                     |
| `loadMore()`                                                                                                                       | Infinite mode: request the next page or cursor and append its rows. Does nothing while a request is in flight, when there is no next page, or when `infinite` is off |
| `clearFilters()`                                                                                                                   | Remove all filters                                                                                                                                                   |
| `setColumnSearch(column, text)`                                                                                                    | Per-column search, debounced                                                                                                                                         |
| `toggleSort(column, multi = false)`                                                                                                | Cycles ascending, descending, off. `multi` (for example Shift+click) adds to or updates the sort list instead of replacing it. Non-sortable columns are ignored      |
| `setSorts(sorts)`                                                                                                                  | Set the whole sort list                                                                                                                                              |
| `setPerPage(n)`                                                                                                                    | Only values in `per_page_options` are accepted                                                                                                                       |
| `goTo(target)`                                                                                                                     | Go to a page or cursor, usually `state.pages.next` / `.previous`                                                                                                     |
| `reset()`                                                                                                                          | Back to the server defaults and clear selection                                                                                                                      |
| `getRowKey(row)`, `isSelected(key)`, `toggleRow(key)`, `togglePage()`, `setSelected(keys)`, `clearSelection()`                     | Selection                                                                                                                                                            |
| `setColumnVisible(column, visible)`, `toggleColumn(column)`, `resetColumns()`                                                      | Column visibility                                                                                                                                                    |

Every table-changing action resets to page 1 and issues one navigation. A pending debounced navigation is superseded by any other navigation, which already carries the text typed so far.

## Options

Passed to `useDataTable(table, options)` and, for the same names, as props on `DataTable`:

| Option                          | Default                        |                                                                                                           |
| ------------------------------- | ------------------------------ | --------------------------------------------------------------------------------------------------------- |
| `debounce`                      | `300`                          | Milliseconds after typing before navigating (search, text filters, column search)                         |
| `preserveScroll`                | `true`                         | Passed to the visit                                                                                       |
| `preserveState`                 | `true`                         | Passed to the visit                                                                                       |
| `replace`                       | `true`                         | Table changes replace the history entry instead of adding one                                             |
| `only`                          | all props                      | Partial reload: only these Inertia props are refreshed, e.g. `['users']`                                  |
| `rowKey`                        | `'id'`                         | A property path (nested paths like `team.id` work) or a function `(row) => string \| number`              |
| `navigate`                      | Inertia router                 | Replaces how navigation happens, see below                                                                |
| `sendReorder`, `onReordered`    | JSON POST with the XSRF cookie | Row reordering: how a move is saved, and a callback after it was ([details](reordering.md))               |
| `infinite`                      | `false`                        | Accumulate rows across pages; see `loadMore()` and [Infinite scrolling](components.md#infinite-scrolling) |
| `selected`, `onSelectionChange` | uncontrolled                   | Controlled selection                                                                                      |
| `storage`, `storageKey`         | off                            | Persist column visibility                                                                                 |

## Selection

Selection is a list of row keys. It never implies authorization and never changes data; it is state for **your** actions (bulk bars, exports, mutations you authorize yourself).

- **Uncontrolled** (default): the table keeps the keys. When a new page or filter arrives, only keys still on the page stay selected.
- **Controlled**: pass `selected` and `onSelectionChange`. You own the keys, and nothing is dropped when the page changes, so you can keep a selection across pages by storing keys yourself.
- `togglePage()` selects every row on the page, or unselects them if all are selected. `state.pageSelection` drives an indeterminate header checkbox.
- Rows with no usable key (not a string or number) are skipped.

## Column visibility and storage

Columns marked `hidden()` on the server start hidden; `toggleColumn()` lets the user show or hide any column. Choices are in-memory unless you provide storage:

```ts
import { browserStorage } from '@anil-labs/inertia-datatable/react'

useDataTable(users, { storage: browserStorage('local') })
```

- Disabled unless `storage` is provided. The key is `inertia-datatable:{table name or "default"}:columns` unless you pass `storageKey`.
- Only known columns and boolean values are accepted from storage; corrupt data is ignored.
- `browserStorage()` reads `window` lazily on each call, so importing or rendering on the server never touches it, and blocked or full storage silently degrades to a no-op. `memoryStorage()` is provided for tests. Any object with `getItem`, `setItem` and `removeItem` works.

## Replacing navigation

`navigate` receives the final URL and the visit options, so the table can run without Inertia (tests, Storybook, other routers):

```ts
useDataTable(users, {
    navigate: (url, { preserveState, preserveScroll, replace, only, preserveUrl, onStart, onFinish }) => {
        myRouter.visit(url, { replace })
    },
})
```

Call `onStart` and `onFinish` if you want `state.loading` to work. The URL uses the key names the server reported (`table.keys`), omits values equal to the server defaults, and keeps other query parameters, including other tables' on the same page.

## Core controller

For anything else, use the controller directly. It is what the hooks wrap:

```ts
import { DataTableController } from '@anil-labs/inertia-datatable/core'

const controller = new DataTableController(payload, { navigate: (url) => location.assign(url) })
const unsubscribe = controller.subscribe(() => render(controller.getSnapshot()))
controller.setSearch('ann')
// when new server data arrives: controller.setTable(nextPayload, true)
controller.dispose() // cancels pending debounced navigations
```

## Built-in component props

`DataTable` accepts `table`, `searchPlaceholder`, `exportUrl`, and every option above except `storage`, `storageKey`, `selected` and `onSelectionChange`. It renders sortable headers with `aria-sort`, `aria-busy` while loading, search, select filters, page size and pagination. Shift+click on a sortable header adds a secondary sort. The remaining controls (all filter types, selection, column picker) and customization options are described in [Components and theming](components.md).
