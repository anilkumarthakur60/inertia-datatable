# Reordering rows and columns

## Dragging rows

Rows can be dragged into a new order, and the order is saved on the server. It needs an integer **position column** and one POST route.

### Server

```php
use Anil\InertiaDataTable\Column;
use Anil\InertiaDataTable\DataTable;

function tasksTable(Project $project): DataTable
{
    return DataTable::make($project->tasks())
        ->columns([
            Column::make('title'),
            Column::make('position')->sortable(),
        ])
        ->defaultSort('position')
        ->reorderable('position', route('projects.tasks.reorder', $project));
}

// GET: render the table
Route::get('projects/{project}/tasks', fn (Project $project) => Inertia::render('Tasks/Index', [
    'tasks' => tasksTable($project)->resolve(),
]));

// POST: save a move. Same base query, same authorization as the GET route.
Route::post('projects/{project}/tasks/reorder', fn (Request $request, Project $project) => tasksTable($project)->reorder($request));
```

- `reorderable($column, $url)`: `$column` must be a declared, sortable, database-backed column; `$url` is a path starting with `/` or an `http(s)` URL.
- `reorder($request)` applies the move and returns JSON `{ "id": "2", "position": 5 }`.
- **The base query is the boundary.** Both the row being moved and the row it is dropped next to must be visible to it, otherwise the response is 404 and nothing changes. Protect the route exactly like the table route.
- Invalid input (a missing field, `position` other than `before`/`after`, the same row twice, a row whose position is empty or not an integer) is a 422.
- Positions must be **unique integers within the scope of the base query** (here, one project). Only the rows between the old and the new slot are renumbered, by one, in a transaction with the two rows locked. Writes go through the query builder, so model events and `updated_at` are not touched for the shifted rows.
- Set a position when you create rows (for example `max(position) + 1`); a row with `null` cannot be moved.

### Client

Nothing to enable: when the payload says the table is reorderable, a handle column appears.

```tsx
<DataTable table={tasks} /> // React
```

```vue
<DataTable :table="tasks" />
<!-- Vue -->
```

- **Mouse, touch and pen:** press the handle, drag, release. A line shows where the row will land; rows are not shuffled while you drag, and Escape cancels.
- **Keyboard:** focus the handle, press Space to pick the row up, use Up/Down (Home and End jump) to choose the slot, Space to drop, Escape to cancel. Each step is announced to screen readers.
- The new order appears at once. If saving fails, the old order is restored and an alert says so.
- The handles are active **only while the table is sorted by the position column, ascending**; otherwise the displayed order is not the saved order, so dragging would be meaningless. They are dimmed and explain why. `defaultSort('position')` makes this the starting state.
- With filters or a search active you can still drag: the row lands next to the row you dropped it on, and hidden rows keep their relative places.
- A row can only be dropped among the rows currently loaded. To move a row across pages, use [infinite scrolling](components.md#infinite-scrolling) or a larger page size. The list does not auto-scroll while dragging.

**Saving.** The default sender POSTs `{ "id": "2", "target": "5", "position": "after" }` as JSON to the URL, with Laravel's `XSRF-TOKEN` cookie as the `X-XSRF-TOKEN` header, which is what an Inertia app already has. For token-based APIs or other transports, pass `sendReorder`; reject (or throw) to report failure:

```tsx
<DataTable
    table={tasks}
    sendReorder={async (url, { id, target, position }) => {
        await api.post(url, { id, target, position })
    }}
    onReordered={(keys) => console.log('saved order', keys)}
/>
```

Row keys come from `rowKey` (default `id`) and are sent as strings.

## Dragging columns

Add `reorderColumns` for a drag grip in every column header (it appears on hover, and always on touch screens). Mouse, touch and keyboard work the same way (Space, Left/Right arrows, Space; the arrows follow the reading direction in right-to-left layouts).

```tsx
<DataTable table={users} reorderColumns columnPicker storage={browserStorage()} />
```

The Columns menu also lists the columns in their current order with **Move earlier / Move later** buttons, and a **Reset columns** button once you have changed anything. The order is remembered together with column visibility, so pass `storage` (see [Headless usage](headless.md)); without it the order lasts until the page is reloaded. Hidden columns keep their place in the order. Columns the server adds later appear after the saved ones.

## Headless

`actions.startMove(key)`, `moveTo(index)`, `moveBy(delta)`, `commitMove()`, `cancelMove()` drive row moves; `startColumnMove(key)`, `moveColumnTo(index)`, `moveColumnBy(delta)`, `commitColumnMove()`, `cancelColumnMove()` and `moveColumn(key, delta)` drive columns. State: `state.reorder` (`available`, `enabled`, `move`, `saving`, `failed`), `state.columnMove`, `state.columnOrder`. The core exports `beginPointerDrag`, `indexAtPoint`, `handleMoveKey` and `describeReorder` so a custom table can reuse the pointer and keyboard behavior, and the parts `RowHandle`, `ColumnGrip` and `ReorderNotice` are exported from both adapters. Give each `<tr>` a `data-idt-row={index}` and each `<th>` a `data-idt-col={index}` so the drop target can be found.
