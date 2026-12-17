# Inertia DataTable

Vue 3 and React table components for the Laravel `anil/inertia-datatable` package.

![Inertia DataTable in the light theme](https://raw.githubusercontent.com/anilkumarthakur60/inertia-datatable/main/docs/public/screenshots/table-light.png)

Install this package and the adapter used by your application:

```bash
npm install @anil-labs/inertia-datatable @inertiajs/vue3 vue
```

For React, install `@inertiajs/react`, `react` and `react-dom` instead. The framework adapters are separate entry points, so an application only needs its chosen adapter.

## Vue 3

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
import { DataTable, type DataTablePayload } from '@anil-labs/inertia-datatable/react'
import '@anil-labs/inertia-datatable/style.css'

type User = { id: number; name: string; email: string }

export default function Users({ users }: { users: DataTablePayload<User> }) {
    return <DataTable table={users} />
}
```

The components expect the serializable payload returned by the Laravel package. It includes validated table state, column definitions, pagination metadata and allowed page-size options.

## What you get

- A composed `DataTable` with search, every filter type, multi-sort, per-column search, selection, a column picker, CSV export link, expandable rows, and slots (Vue) / render props (React) for cells, row actions, toolbar and empty states.
- `useDataTable`: headless state and actions to build your own UI.
- `@anil-labs/inertia-datatable/core`: the framework-neutral controller and helpers behind both.
- i18n (`messages`, `locale`, `dir`), CSS-variable theming with dark mode, `classNames` and `unstyled`.

The package is ESM-only. Import only the documented entry points (`/vue`, `/react`, `/core`, `/style.css`).

## Headless usage

`useDataTable` gives you state and actions without markup, and `@anil-labs/inertia-datatable/core` exposes the framework-neutral `DataTableController` they are built on.

```tsx
const { state, actions } = useDataTable(users, { rowKey: 'id' })
// state.rows, state.pages, actions.setSearch('ann'), actions.toggleSort('name')
```

## Documentation

Full documentation (server setup, columns, filtering, export, examples, theming, troubleshooting, compatibility) lives with the Laravel package in the repository's `docs/` folder. This package works with the Laravel package `anil/inertia-datatable`, which produces the `table` payload it renders.
