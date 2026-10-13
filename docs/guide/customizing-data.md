# Customizing queries, rows and sources

## Query hook

```php
DataTable::make($query)
    ->columns([...])
    ->tapQuery(function (Builder $query, array $state) {
        $query->withCount('orders');
    })
```

Runs on the cloned query **after** search, filters and sorting, **before** pagination. `$state` is the validated state array (`search`, `sort`, `sorts`, `filters`, `page`, ...): never raw request input. Call `tapQuery()` several times to add several hooks, in order.

## Row pipeline

Each row is built in this order:

1. `Model::toArray()` (respects `$hidden`, `$visible`, casts), or your `rows()` projection
2. `onlyDeclaredColumns()` narrowing, if enabled
3. `value()` / `computed()` results written to their column names
4. `mapRows()` callbacks, in the order added

```php
->mapRows(fn (array $row, Model $model) => $row + ['can_edit' => $user->can('update', $model)])
```

`mapRows` callbacks receive the row array and the model and must return an array (anything else throws).

### Narrowing what is sent

```php
->onlyDeclaredColumns()                // declared columns + the primary key
->onlyDeclaredColumns(['uuid'])        // ...plus extra keys
```

Built from `toArray()`, so hidden attributes can never be added back. For a relationship column such as `team.name`, only `team.name` is sent, not the rest of the related model. This is the recommended way to keep eager-loaded relations narrow.

```php
->rows(fn (Model $model) => ['id' => $model->id, 'name' => $model->name])
```

`rows()` replaces `toArray()` entirely. It is opt-in and you are responsible for not exposing sensitive attributes.

## Extra payload data

```php
->extra(fn (array $rows, array $state) => ['can_create' => $user->can('create', Post::class)])
```

Returned as `extra` in the payload (absent when not set). Use it for application-owned data such as permission flags; the table never interprets it. Keep it serializable.

## Sources

`DataTable::make()` accepts an Eloquent builder or a `hasMany` / `morphMany` / `hasOne` relation:

```php
DataTable::make($team->users())->columns([...]);
```

Other relation types (`belongsToMany`, `hasManyThrough`) join tables internally and are not accepted directly; start from the related model instead:

```php
DataTable::make(Role::query()->whereHas('users', fn ($q) => $q->whereKey($user->id)));
```

Not supported: `DB::table()` (Illuminate Query Builder) sources. A table source must be an Eloquent `Builder` or an accepted Eloquent relation. Other source types require a later package API and are not an implicit fallback.

## Reusable table definitions

```php
final class UsersTable implements TableDefinition, ConfiguresTable
{
    public function __construct(private readonly Request $request) {}   // injected by the container

    public function query(): Builder
    {
        return User::query()->where('team_id', $this->request->user()->team_id);
    }

    public function columns(): array
    {
        return [Column::make('name')->searchable()->sortable()];
    }

    public function configure(DataTable $table): void
    {
        $table->name('users')->defaultSort('name');
    }
}

DataTable::from(UsersTable::class)->resolve();
```

`ConfiguresTable` is optional (interface segregation): implement only `TableDefinition` if you need no settings. The class form compiles to the same `DataTable`.
