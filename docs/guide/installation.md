# Installation and quick start

## Requirements

- PHP 8.3+, Laravel 12 or 13
- Inertia.js 2 or 3 with Vue 3 or React 18/19
- Node.js 20+

## Install

```bash
composer require anil/inertia-datatable
npm install @anil-labs/inertia-datatable @inertiajs/vue3 vue          # Vue
npm install @anil-labs/inertia-datatable @inertiajs/react react react-dom   # React
```

The Vue and React adapters are separate entry points (`@anil-labs/inertia-datatable/vue`, `/react`). An app only needs the peers of the adapter it imports; the other framework is never loaded.

## First table

```php
use Anil\InertiaDataTable\Column;
use Anil\InertiaDataTable\DataTable;

public function index()
{
    $users = DataTable::make(
        User::query()->where('team_id', auth()->user()->team_id) // authorization + tenant scope
    )
        ->columns([
            Column::make('name')->searchable()->sortable(),
            Column::make('email')->searchable(),
            Column::make('status')->filterable(['active' => 'Active', 'inactive' => 'Inactive']),
        ])
        ->perPageOptions([10, 25, 50], default: 25)
        ->resolve();

    return Inertia::render('Users/Index', ['users' => $users]);
}
```

`resolve()` reads the current request. Pass a request explicitly to resolve from something else: `->resolve($request)`.

Optional: publish the config with `php artisan vendor:publish --tag=inertia-datatable-config`; see [Configuration](configuration.md).

The base query is the authorization and tenant boundary; see [Security](security.md).

## Vue

```vue
<script setup lang="ts">
import { DataTable } from '@anil-labs/inertia-datatable/vue'
import '@anil-labs/inertia-datatable/style.css'
defineProps<{ users: Record<string, unknown> }>()
</script>

<template>
    <DataTable :table="users" />
</template>
```

## React

```tsx
import { DataTable } from '@anil-labs/inertia-datatable/react'
import '@anil-labs/inertia-datatable/style.css'

export default function Index({ users }) {
    return <DataTable table={users} />
}
```

## UI scope

The built-in components render search, every filter type, multi-sort, per-column search, selection, a column picker, page size, pagination and CSV export, with slots or render props for cells, row actions, expandable rows and empty states. See [Components and theming](components.md). For a fully custom layout use [`useDataTable`](headless.md).
