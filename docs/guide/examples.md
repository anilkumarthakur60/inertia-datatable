# Examples

Complete, copy-ready examples, verified against the package when written (see the note at the end).

The scenario: a team's users with search, sorting, three filter types, a relationship column, selection with a bulk action, a column picker and CSV export.

## Server

### The table definition

One class owns the base query and the columns, so the page and the export can never disagree.

```php
<?php

namespace App\Tables;

use Anil\InertiaDataTable\Column;
use Anil\InertiaDataTable\Contracts\TableDefinition;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;

final class UsersTable implements TableDefinition
{
    // Resolved through the container: constructor dependencies are injected.
    public function __construct(private readonly Request $request) {}

    public function query(): Builder
    {
        // The authorization and tenant boundary. Everything the URL can ask for is narrower than this.
        return User::query()->where('team_id', $this->request->user()->team_id);
    }

    public function columns(): array
    {
        return [
            Column::make('name')->searchable()->columnSearchable()->sortable()->exportable(),
            Column::make('email')->searchable()->exportable(),
            Column::make('team.name')->label('Team')->exportable(),
            Column::make('status')
                ->type('badge')
                ->filterable(['active' => 'Active', 'invited' => 'Invited', 'suspended' => 'Suspended'])
                ->exportable(),
            Column::make('role')->multiFilter(['admin' => 'Admin', 'editor' => 'Editor', 'viewer' => 'Viewer']),
            Column::make('created_at')
                ->label('Joined')
                ->type('date')
                ->sortable()
                ->dateRangeFilter()
                ->exportable(),
        ];
    }
}
```

### Controller and routes

```php
<?php

namespace App\Http\Controllers;

use Anil\InertiaDataTable\DataTable;
use App\Tables\UsersTable;
use Inertia\Inertia;
use Inertia\Response;

final class UserController
{
    public function index(): Response
    {
        return Inertia::render('Users/Index', [
            'users' => DataTable::from(UsersTable::class)
                ->perPageOptions([10, 25, 50], default: 25)
                ->defaultSort('-created_at')
                ->resolve(),
        ]);
    }

    public function export()
    {
        return DataTable::from(UsersTable::class)->export(filename: 'users.csv');
    }
}
```

```php
// routes/web.php: both routes need the same authentication and tenant scoping
Route::middleware('auth')->group(function () {
    Route::get('/users', [UserController::class, 'index']);
    Route::get('/users/export', [UserController::class, 'export'])->middleware('can:export-users');
});
```

Bulk actions are yours to implement and authorize. Never trust the selected ids: scope them through the same base query.

```php
// In UserController, which also needs: use App\Tables\UsersTable; use Illuminate\Http\Request;
public function archive(Request $request)
{
    $ids = $request->validate(['ids' => ['required', 'array', 'max:500'], 'ids.*' => ['integer']])['ids'];

    // Re-apply the tenant scope: only rows the user could see can be touched.
    app(UsersTable::class)->query()->whereKey($ids)->update(['status' => 'suspended']);

    return back();
}
```

## Vue 3

`resources/js/Pages/Users/Index.vue`:

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { router } from '@inertiajs/vue3'
import { DataTable, browserStorage } from '@anil-labs/inertia-datatable/vue'
import type { DataTablePayload, RowKey } from '@anil-labs/inertia-datatable/vue'
import '@anil-labs/inertia-datatable/style.css'

defineProps<{ users: DataTablePayload }>()

const selected = ref<RowKey[]>([])
const storage = browserStorage('local')

function archive() {
    router.post(
        '/users/archive',
        { ids: selected.value },
        {
            onSuccess: () => {
                selected.value = []
            },
        },
    )
}
</script>

<template>
    <DataTable
        :table="users"
        selectable
        column-picker
        column-search
        export-url="/users/export"
        :storage="storage"
        v-model:selected="selected"
    >
        <template #cell-name="{ row, value }">
            <a :href="`/users/${row.id}`">{{ value }}</a>
        </template>

        <template #row-actions="{ row }">
            <a :href="`/users/${row.id}/edit`">Edit</a>
        </template>

        <template #bulk-actions>
            <button type="button" @click="archive">Suspend</button>
        </template>

        <template #empty>No users match these filters.</template>
    </DataTable>
</template>
```

Boolean props (`selectable`, `column-picker`, `column-search`) are plain attributes in Vue templates. `v-model:selected` makes selection controlled: the table reports changes and you own the list. It is the `update:selected` event with the array of selected row keys (`string | number`), so `@update:selected="ids = $event"` works too; React uses `selected` and `onSelectionChange`.

## React

`resources/js/pages/Users/Index.tsx`:

```tsx
import { useState } from 'react'
import { router } from '@inertiajs/react'
import { DataTable, browserStorage } from '@anil-labs/inertia-datatable/react'
import type { DataTablePayload, RowKey } from '@anil-labs/inertia-datatable/react'
import '@anil-labs/inertia-datatable/style.css'

type User = { id: number; name: string; email: string; status: string }

const storage = browserStorage('local')

export default function Index({ users }: { users: DataTablePayload<User> }) {
    const [selected, setSelected] = useState<RowKey[]>([])

    return (
        <DataTable
            table={users}
            selectable
            columnPicker
            columnSearch
            exportUrl="/users/export"
            storage={storage}
            selected={selected}
            onSelectionChange={setSelected}
            cells={{
                name: ({ row, value }) => <a href={`/users/${row.id}`}>{String(value)}</a>,
            }}
            rowActions={(row) => <a href={`/users/${row.id}/edit`}>Edit</a>}
            bulkActions={() => (
                <button
                    type="button"
                    onClick={() =>
                        router.post('/users/archive', { ids: selected }, { onSuccess: () => setSelected([]) })
                    }
                >
                    Suspend
                </button>
            )}
            empty={<p>No users match these filters.</p>}
        />
    )
}
```

`browserStorage('local')` is cheap and SSR-safe, so creating it once outside the component is just tidier; it is not required.

## Two tables on one page

Give each table a `name`. Every query-string key is prefixed with it, so the two tables keep separate search, sort and page state in the same URL, and changing one preserves the other.

```php
return Inertia::render('Dashboard', [
    'users' => DataTable::from(UsersTable::class)->name('users')->resolve(),
    'teams' => DataTable::from(TeamsTable::class)->name('teams')->resolve(),
]);
```

```vue
<DataTable :table="users" />
<DataTable :table="teams" />
```

The URL then looks like `/dashboard?users_q=ann&users_page=2&teams_sort=-name`. The payload's `keys` tells the client which names to use, so nothing else needs configuring. The CSV export for a named table reads the same prefixed keys.

## A fully custom UI with the hook

When the built-in layout is not what you want, use the state and actions directly (React shown; Vue is identical apart from `state.value`):

```tsx
import { useDataTable } from '@anil-labs/inertia-datatable/react'
import type { DataTablePayload } from '@anil-labs/inertia-datatable/react'

type User = { id: number; name: string; email: string }

export default function Index({ users }: { users: DataTablePayload<User> }) {
    const { state, actions } = useDataTable(users, { rowKey: 'id', debounce: 250 })

    return (
        <div aria-busy={state.loading}>
            <input
                value={state.search}
                onChange={(event) => actions.setSearch(event.target.value)}
                placeholder="Search people"
            />

            <ul>
                {state.rows.map((row) => (
                    <li key={row.id}>
                        <label>
                            <input
                                type="checkbox"
                                checked={actions.isSelected(row.id)}
                                onChange={() => actions.toggleRow(row.id)}
                            />
                            {row.name} ({row.email})
                        </label>
                    </li>
                ))}
            </ul>

            <button disabled={!state.pages.canPrevious} onClick={() => actions.goTo(state.pages.previous)}>
                Previous
            </button>
            <button disabled={!state.pages.canNext} onClick={() => actions.goTo(state.pages.next)}>
                Next
            </button>
        </div>
    )
}
```

See [Headless usage](headless.md) for every state field and action.

## Common implementation recipes

Use these combinations when the first examples do not match the shape of your page:

| Use case                       | Server                                                                      | Client                                             |
| ------------------------------ | --------------------------------------------------------------------------- | -------------------------------------------------- |
| Read-only report               | `make()` or `from()`, declared sortable/filterable/exportable columns       | `<DataTable>` with `exportUrl`                     |
| Public catalog                 | Tenant-scoped query, `textFilter()` and `dateRangeFilter()`                 | Search, filters and pagination                     |
| User or team administration    | Scope by tenant, add `editable()` and `editableWhen()`                      | `<DataTable selectable>` plus a bulk action        |
| Related data                   | Dotted relation columns, `with()` and `sortUsing()`                         | Normal `<DataTable>`; no extra client setup        |
| Denormalized or derived values | `computed()` plus `sortUsing()`/`filterUsing()`                             | Custom `cells`/`cell-*` renderer                   |
| Long audit log                 | `paginationMode('cursor')` or `'simple'`                                    | `infinite` or regular pagination                   |
| Kanban or ranked list          | Integer position column with `reorderable()`                                | Built-in row handles and `defaultSort('position')` |
| Editable grid                  | Plain model columns with `editable()`, `editableSelect()` or `toggleable()` | Built-in editors; custom `sendEdit` if needed      |
| Large custom table             | Payload plus `useDataTable()`                                               | Your markup and existing design system             |

### Authorized bulk mutation

Selection is client state, not a server authorization mechanism. Validate ids and reapply the same tenant scope before every mutation:

```php
public function archive(Request $request)
{
    $ids = $request->validate([
        'ids' => ['required', 'array', 'max:500'],
        'ids.*' => ['integer'],
    ])['ids'];

    app(UsersTable::class)
        ->query()
        ->whereKey($ids)
        ->update(['status' => 'suspended']);

    return back();
}
```

### Extra data for conditional UI

Use `extra()` for permissions or options the table does not interpret:

```php
DataTable::make($query)
    ->columns($columns)
    ->extra(fn () => [
        'can_create' => auth()->user()->can('create', User::class),
        'teams' => Team::whereBelongsTo(auth()->user())->pluck('name', 'id'),
    ])
    ->resolve();
```

Both adapters receive it at `table.extra`. It may be absent if `extra()` was not called.

### Cursor pagination

Cursor pagination avoids count and offset queries, but it needs a deterministic order. It works with real sortable columns and is suitable for feeds and large logs:

```php
DataTable::make($events)
    ->columns([
        Column::make('created_at')->sortable(),
        Column::make('event'),
    ])
    ->paginationMode('cursor')
    ->resolve();
```

Use `state.cursor`, `meta.next_cursor` and `meta.prev_cursor` only as opaque values. Do not decode or construct them in application code. Cursor mode omits `current_page`, `last_page` and `total`.

### Custom filter and sort

Use `filterUsing()` for one allow-listed query rule or a `Contracts\Filter` implementation for a reusable filter shape:

```php
Column::make('email')->filterUsing(
    ['gmail' => 'Gmail', 'company' => 'Company'],
    fn ($query, $value) => match ($value) {
        'gmail' => $query->where('email', 'like', '%@gmail.com'),
        'company' => $query->where('email', 'like', '%@example.com'),
    },
);

Column::make('team.name')->sortUsing(
    fn ($query, $direction) => $query->orderBy(
        Team::select('name')->whereColumn('teams.id', 'users.team_id'),
        $direction,
    ),
);
```

### Export with the same authorization

The page and export should use the same reusable table definition:

```php
Route::get('/users/export', [UserController::class, 'export'])
    ->middleware('can:export-users');

public function export()
{
    return DataTable::from(UsersTable::class)
        ->export(filename: 'users.csv');
}
```

Mark only the columns that belong in the CSV with `exportable()` or `exportUsing()`. Reapply route authorization and tenant scope; the CSV does not expand the table route's query.

## How these examples were verified

When written, the PHP blocks were extracted from this file and executed against an in-memory database: the page action with its defaults, hostile filter and sort values, the export, two named tables on one request, and the bulk action. The Vue and React pages were type-checked against the built package inside a Vue 3 and a React 19 Inertia 3 app. These checks are not yet part of the repository's test suite (planned for the test-hardening phase), and nothing here was checked in a browser, so treat visual details as unverified.
