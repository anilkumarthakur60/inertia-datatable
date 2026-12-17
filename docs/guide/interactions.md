# Editing and row interactions

Four interactions work on a row without leaving the table: **switches**, **inline editing**, an **expand chevron** and a **row menu**. Switches and inline editing save through one server route; the other two are client-only.

## Edit cells in place

![A post title being edited in place in the first row](/screenshots/inline-edit.png)

Mark columns and give the table one save route.

```php
$table = DataTable::make(Post::query()->where('team_id', $team->id))
    ->columns([
        Column::make('title')->editable('text')->editRules(['required', 'max:120']),
        Column::make('views')->editable('number')->editRules(['integer', 'min:0']),
        Column::make('status')->editableSelect(['draft' => 'Draft', 'live' => 'Live']),
        Column::make('featured')->type('boolean')->toggleable(),
        Column::make('due_on')->editable('date'),
    ])
    ->editable('/posts/update');

Route::post('/posts/update', fn (Request $request) => $table()->update($request));
```

| Column method                            | UI                                                                  |
| ---------------------------------------- | ------------------------------------------------------------------- |
| `toggleable()`                           | A switch (for a boolean)                                            |
| `editable('text' \| 'number' \| 'date')` | The value turns into an input on click or Enter                     |
| `editableSelect([...])`                  | The value turns into a select                                       |
| `editRules([...])`                       | Laravel rules for the new value. Replaces the defaults for the type |
| `editableWhen(fn (Model $row): bool)`    | Per-row lock                                                        |

The UI saves with Enter or by leaving the field and cancels with Escape. The new value shows at once. If the server refuses, the old value returns and the server's message appears under the cell. A check mark confirms a save.

### What the server enforces

`update()` is the security boundary, not the UI:

- The row must be visible to the table's **base query** (otherwise 404), so a user cannot edit rows they cannot see.
- The column must be declared editable (otherwise 422). `owner_id`, `id` and every other column are refused.
- The row must pass `editableWhen()` (otherwise 403). Locked rows are also sent to the UI, which shows a disabled control.
- The value must pass the column's rules (otherwise 422). The defaults are `boolean` for switches, `numeric`, `date`, a value from the list for selects, and `string|max:255` for text.
- The change is saved through the model (`forceFill` then `save`), so casts, events and `updated_at` apply. The row is re-read and returned, so derived columns refresh.

Only plain database columns on the table's own model can be edited. Computed columns and relation paths such as `category.name` are refused when you declare them.

Protect the route exactly like the table route (middleware, policies). For per-user rules, put them in `editableWhen()` or in the base query.

### Custom save and events

```tsx
<DataTable
    table={posts}
    sendEdit={async (url, { id, column, value }) => {
        /* call your API */
    }}
    onEdited={({ key, column, value }) => {}}
/>
```

`sendEdit` replaces the default JSON POST. Throw `EditError('Message', status)` to show your own message. A cell given a custom renderer (`cells` or a `cell-*` slot) is not editable by the table; call `actions.editCell(key, column, value)` yourself.

## Expand chevron

![The first row expanded to show a description below it](/screenshots/expanded-row.png)

```tsx
<DataTable table={posts} expandToggle renderExpanded={(row) => <Details row={row} />} />
```

Vue uses `expand-toggle` and the `expanded` slot. The chevron opens and closes the panel and sets `aria-expanded`. You can still control rows yourself with `expanded`.

## Row menu

![The row menu open with a Copy title action and a destructive Archive post action](/screenshots/row-actions.png)

```tsx
<DataTable
    table={posts}
    rowMenu={(row) => [
        { label: 'Open', href: `/posts/${row.id}` },
        { label: 'Copy title', onSelect: () => navigator.clipboard.writeText(row.title) },
        { separator: true, label: '-' },
        {
            label: 'Delete',
            destructive: true,
            confirm: `Delete "${row.title}"?`,
            onSelect: () => router.delete(`/posts/${row.id}`),
        },
    ]}
/>
```

An item has `label` plus `onSelect` or `href`. `destructive` colors it, `confirm` asks first (`true` shows a generic question), `disabled` greys it and `separator: true` draws a divider. Return an empty array to hide the menu for a row. Arrow keys, Home and End move, Escape closes and returns focus to the button, and the menu closes on scroll.

## Messages and classes

New message keys: `editCell`, `editLocked`, `editFailed`, `editFailedGeneric`, `saved`, `expandHeader`, `rowMenu`, `confirmTitle`, `confirm`, `cancel`. Class keys: `switch`, `switchThumb`, `editButton`, `editInput`, `editError`, `editSaved`, `expandCell`, `rowMenu`, `rowMenuButton`, `rowMenuPanel`, `menuItem`, `menuItemDanger`, `menuConfirm`, `buttonDanger`.
