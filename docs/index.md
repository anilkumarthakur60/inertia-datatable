---
layout: home
title: Inertia DataTable
titleTemplate: Laravel and Inertia.js
hero:
    name: Inertia DataTable
    text: Server-side tables for Laravel and Inertia.js
    tagline: Define capabilities on the server. Render with Vue 3 or React.
    actions:
        - theme: brand
          text: Get started
          link: /guide/installation
        - theme: alt
          text: Explore examples
          link: /guide/examples
        - theme: alt
          text: API reference
          link: /api-reference
features:
    - title: Server-side by design
      details: Validate and apply search, sorting, filters, and pagination to an authorized Eloquent query.
    - title: Vue and React
      details: Use framework-specific adapters with a shared payload contract, or build your own UI with the headless API.
    - title: Built for real applications
      details: Relationship columns, multi-sort, typed filters, cursor pagination, infinite scrolling, CSV export, selection, inline editing and toggles, row menus, drag-to-reorder, light and dark themes, translations and accessible controls.
---

## Preview

![A table with search, filters, header column filters, a serial-number column, status badges, switches, row menus and pagination, in the default light theme](/screenshots/table-light.png)

The same table in the dark theme with a custom brand color and two rows selected:

![The table in the dark theme with a purple brand color, two selected rows and a selection bar](/screenshots/table-dark-brand.png)

## Documentation

The package is pre-release. Check [Compatibility](/compatibility) for the distinction between declared support and what has been verified.

### Guides

| Area        | Pages                                                                                                                                                                                                                                             |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Get started | [Installation and quick start](/guide/installation), [Examples](/guide/examples), [Configuration](/guide/configuration)                                                                                                                           |
| Server      | [Columns](/guide/columns), [Filtering](/guide/filtering), [Sorting and search](/guide/sorting-and-search), [Customizing data](/guide/customizing-data), [CSV export](/guide/export), [Security](/guide/security)                                  |
| Client      | [Components and theming](/guide/components), [Headless usage](/guide/headless), [Editing and interactions](/guide/interactions), [Reordering](/guide/reordering)                                                                                  |
| Reference   | [API reference](/api-reference), [Messages](/reference/messages), [Class names](/reference/class-names), [Compatibility](/compatibility), [Extending](/guide/extending), [Troubleshooting](/guide/troubleshooting), [Upgrading](/guide/upgrading) |
| Maintainers | [Requirements](/requirements), [Implementation plan](/plans/2026-12-17-datatable-phases), [Releasing](/releasing)                                                                                                                                 |

### Choose the right feature

| If you need                                       | Start with                                                                                                                                     |
| ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| A basic searchable, sortable, filtered table      | [Installation](/guide/installation), [Columns](/guide/columns), [Sorting and search](/guide/sorting-and-search), [Filtering](/guide/filtering) |
| Several tables in one page                        | [Configuration: multiple tables](/guide/configuration#multiple-tables-on-one-page)                                                             |
| Relationship or computed values                   | [Columns: relationship columns](/guide/columns#relationship-columns), [Customizing data](/guide/customizing-data)                              |
| A custom UI or reusable controls                  | [Headless usage](/guide/headless), [Extending](/guide/extending)                                                                               |
| Inline editing or row actions                     | [Editing and row interactions](/guide/interactions)                                                                                            |
| Drag-to-reorder rows or columns                   | [Reordering](/guide/reordering)                                                                                                                |
| CSV downloads                                     | [CSV export](/guide/export)                                                                                                                    |
| Light, dark or branded colors                     | [Components: styling and theming](/guide/components#styling)                                                                                   |
| Another language or right-to-left layout          | [Components: text, locale and direction](/guide/components#text-locale-and-direction), [Messages reference](/reference/messages)               |
| Selection and bulk actions                        | [Components](/guide/components), [Examples: authorized bulk mutation](/guide/examples#authorized-bulk-mutation)                                |
| Row numbers, expandable rows, column visibility   | [Components](/guide/components), [Headless: column visibility](/guide/headless#column-visibility-and-storage)                                  |
| Infinite loading                                  | [Components: infinite scrolling](/guide/components#infinite-scrolling)                                                                         |
| Authorization, tenant scope or safe serialization | [Security](/guide/security)                                                                                                                    |

### Built in vs. application-owned

| Built in                                                      | You own                                                                       |
| ------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Validating and normalizing table state from the URL           | Authentication, authorization, and tenant scoping of the route and base query |
| Search, sort, filter, and pagination against declared columns | Which columns, filters, and options exist                                     |
| A serializable payload and Vue/React rendering                | Row actions, editing, imports, and bulk mutations                             |
| Allow-listed custom filter/sort hooks                         | The logic inside your custom callbacks                                        |

For vulnerability reporting, see the project's [security policy](https://github.com/anilkumarthakur60/inertia-datatable/blob/main/SECURITY.md). The root README, changelog, and contribution guide remain available in the [repository](https://github.com/anilkumarthakur60/inertia-datatable).
