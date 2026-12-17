# Inertia DataTable

Server-side data tables for Laravel and Inertia.js, with Vue 3 and React components.

![Inertia DataTable in the light theme](docs/public/screenshots/table-light.png)

You declare columns in PHP. The server validates every requested search, sort, filter and page size against those declarations, runs one query, and returns a typed payload. The Vue and React components render it, or you build your own UI on a headless hook.

> **Status: pre-release (`0.1.0`, unpublished).** The feature set is complete, but the automated tests and the CI workflow (PHP 8.3 to 8.6, MySQL, PostgreSQL, Node 22, 24 and 26) pass. See [Compatibility](docs/compatibility.md) for exactly what has been verified.

## Features

- **Search, sort, filter, paginate**: global and per-column search, multi-column sort, select / multi-select / boolean / text / date-range / custom filters, length, simple and cursor pagination.
- **Safe by construction**: unknown columns, hostile filter values and oversized inputs are dropped, never turned into SQL; values are bound. Your base query is the authorization and tenant boundary.
- **Relationships and computed values**: dotted relation columns with eager loading, value resolvers, row projection, query and row hooks.
- **CSV export**: allow-listed columns, streamed in chunks, with a spreadsheet formula-injection guard.
- **Vue 3 and React**: a composed table in the shadcn style (filters in a side sheet, selection, column picker, expandable rows, slots / render props), exported building blocks, and a headless `useDataTable` hook plus a framework-neutral core.
- **Customizable**: reusable table classes, multiple tables per page, configurable query-string keys, i18n (`messages`, `locale`, RTL), CSS-variable theming with dark mode, `classNames` and `unstyled`.
- **Accessible**: `aria-sort`, live-region announcements, labelled controls, keyboard operable.

## Requirements

PHP 8.3+, Laravel 12 or 13, Inertia.js 2 or 3 with Vue 3 or React 18/19, Node 20+ for building.

## Install

```bash
composer require anil/inertia-datatable
npm install @anil-labs/inertia-datatable @inertiajs/vue3 vue                  # Vue
npm install @anil-labs/inertia-datatable @inertiajs/react react react-dom    # React
```

## Quick start

**Laravel.** Pass an already-authorized query and declare what the URL may ask for:

```php
use Anil\InertiaDataTable\Column;
use Anil\InertiaDataTable\DataTable;

public function index()
{
    $users = DataTable::make(User::query()->where('team_id', auth()->user()->team_id))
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

**Vue:**

```vue
<script setup lang="ts">
import { DataTable } from '@anil-labs/inertia-datatable/vue'
import '@anil-labs/inertia-datatable/style.css'
defineProps<{ users: Record<string, unknown> }>()
</script>

<template><DataTable :table="users" /></template>
```

**React:**

```tsx
import { DataTable } from '@anil-labs/inertia-datatable/react'
import '@anil-labs/inertia-datatable/style.css'

export default function Users({ users }) {
    return <DataTable table={users} />
}
```

Search, sorting, filters and pagination work from the URL (`?q=ann&sort=-name&filters[status]=active&page=2`). For selection, a column picker, export, slots and the rest, see the [examples](docs/guide/examples.md).

## Documentation

Read the documentation at [anilkumarthakur60.github.io/inertia-datatable](https://anilkumarthakur60.github.io/inertia-datatable/), or browse the [VitePress source](docs/index.md). To run the documentation site locally:

```bash
pnpm install
pnpm docs:dev
```

Build and preview it with `pnpm docs:build` and `pnpm docs:preview`. Highlights:

- [Installation and quick start](docs/guide/installation.md) and complete [Examples](docs/guide/examples.md)
- Server: [Configuration](docs/guide/configuration.md), [Columns](docs/guide/columns.md), [Filtering](docs/guide/filtering.md), [Sorting and search](docs/guide/sorting-and-search.md), [Customizing queries and rows](docs/guide/customizing-data.md), [CSV export](docs/guide/export.md)
- Client: [Components and theming](docs/guide/components.md), [Reordering rows and columns](docs/guide/reordering.md), [Editing and row interactions](docs/guide/interactions.md), [Headless usage](docs/guide/headless.md)
- [Security](docs/guide/security.md), [Troubleshooting](docs/guide/troubleshooting.md), [Compatibility](docs/compatibility.md), [Upgrading](docs/guide/upgrading.md), [API reference](docs/api-reference.md)

## Security

The query you pass is the scope boundary: apply authorization and tenant constraints before handing it to `DataTable`. Report vulnerabilities as described in [`SECURITY.md`](SECURITY.md).

## Contributing

See [`CONTRIBUTING.md`](CONTRIBUTING.md) for the repository layout and checks, and [`docs/releasing.md`](docs/releasing.md) for the release procedure. The Laravel package is at the repository root (`src/`), the JavaScript package is the pnpm workspace member `packages/inertia-datatable`.

## License

MIT
