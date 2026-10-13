# CSV export

Export the filtered table as a streamed CSV download. It is an opt-in, allow-listed feature: nothing is exported unless you mark the column.

```php
final class UsersTable implements TableDefinition
{
    public function query(): Builder
    {
        return User::query()->where('team_id', auth()->user()->team_id);
    }

    public function columns(): array
    {
        return [
            Column::make('name')->searchable()->sortable()->exportable(),
            Column::make('email')->exportable(),
            Column::make('team.name')->label('Team')->exportable(),
            Column::make('status')->filterable(['active' => 'Active']),          // not exported
            Column::make('created_at')->exportable()->exportUsing(fn (User $u) => $u->created_at->toDateString()),
        ];
    }
}

// routes/web.php
Route::get('/users', [UserController::class, 'index']);
Route::get('/users/export', [UserController::class, 'export'])->middleware('can:export-users');

// UserController
public function index()  { return Inertia::render('Users/Index', ['users' => DataTable::from(UsersTable::class)->resolve()]); }
public function export() { return DataTable::from(UsersTable::class)->export(filename: 'users.csv'); }
```

Use the **same table definition** for the page and the export so they can never disagree about the base query, columns or filters. The export route is a normal route you own: **apply the same authentication, authorization and tenant scoping as the table route**, plus any export-specific permission.

## What an export contains

- The same base query and the same validated state as the table: `q`, `column_search`, `sort`, `filters` (and defaults). Pagination (`page`, `per_page`, `cursor`) is ignored; an export always covers the whole filtered result.
- Only columns marked `exportable()` (or `exportUsing()`), in declared order, with the translated label as the header.
- Each row goes through the table's row pipeline (`toArray()`, `value()`, `computed()`, `mapRows()`), so a hidden model attribute exports as an empty cell unless you supply it explicitly with `exportUsing()`.
- `exportUsing(Closure)` formats one cell from the model: `fn (Model $m): mixed`. It never receives request input.

Cell conversion: `null` becomes an empty cell, booleans become `true`/`false`, numbers are written as-is, arrays and objects are written as JSON, everything else as text. CSV quoting and newlines inside values are handled for you.

## Spreadsheet formula injection

Text that begins with `=`, `+`, `-`, `@`, a tab or a carriage return is prefixed with a single quote, so Excel, Sheets and LibreOffice show it as text instead of running it. Real numbers (`-5`, `+1.5`, integers and floats) are left alone. Headers get the same treatment.

## Size limits and memory

- Rows are streamed in chunks (`chunk_size`, default 500) with eager loads applied per chunk, so memory stays flat and relationships do not cause N+1 queries.
- `maxExportRows()` (config `export.max_rows`, default 50,000) bounds the result. The filtered row count is checked **before any output is sent**; an export over the limit throws `ExportTooLargeException`, an HTTP 422 with a message saying how many rows matched and what the limit is. Nothing is silently truncated. The limit is also enforced while streaming in case rows were added in between.
- For very large or slow exports, run them from a queued job; that is application-owned.

```php
DataTable::from(UsersTable::class)->maxExportRows(200_000)->export();
```

Configure the defaults in `config/inertia-datatable.php`:

```php
'export' => ['max_rows' => 50000, 'chunk_size' => 500, 'bom' => true],
```

`bom` writes a UTF-8 byte-order mark so Excel detects the encoding. Turn it off for machine consumers.

## Response

A `StreamedResponse` with `Content-Type: text/csv; charset=UTF-8`, `Content-Disposition: attachment`, `Cache-Control: no-store, private` and `X-Content-Type-Options: nosniff`. The file name is chosen by you in code (or defaults to `export-YYYYMMDD-HHMMSS.csv`); it is never taken from the request, and characters outside `A-Za-z0-9._-` are replaced.

`export()` throws `InvalidArgumentException` if no column is exportable, rather than returning an empty file.

## Linking from the UI

Pass your export route to the built-in components. The link carries the table's current search, sort and filters using the table's own key names:

```vue
<DataTable :table="users" export-url="/users/export" />
```

```tsx
<DataTable table={users} exportUrl="/users/export" />
```

Or build the URL yourself with `buildExportUrl(table, '/users/export')` from the adapter's `core` helpers.
