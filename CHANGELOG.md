# Changelog

All notable changes are documented here. This project follows [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.1.0] - 2026-12-17

First release. Published as `anil/inertia-datatable` on Packagist and `@anil-labs/inertia-datatable` on npm.

### Added

- **Editing and row interactions.** `Column::editable()`, `toggleable()`, `editableSelect()`, `editRules()`, `editableWhen()` and `DataTable::editable()`/`update()` save one cell through the model, with the base query, per-row lock and validation enforced on the server. The UI gets a switch, inline text/number/date/select editing with optimistic update and rollback, an `expandToggle` chevron and a `rowMenu` with confirm. See [Editing and row interactions](docs/guide/interactions.md).
- `rowNumbers` prop: a leading serial-number (SN) column that continues across pages. Cell renderers also receive `index` and `number`; core helper `rowNumber`.
- `theme` (`auto`, `light`, `dark`, `system`) and `colors` props; core helpers `colorVariables` and `themeAttribute`.
- **Row reordering by drag and drop.** `reorderable($column, $url)` plus `DataTable::reorder($request)` on the server (scoped to the base query, transactional, 404/422 on bad input); a handle column with mouse, touch and keyboard support, drop indicators, screen-reader announcements, optimistic update with restore-on-failure. Headless actions `startMove`, `moveTo`, `moveBy`, `commitMove`, `cancelMove`; `sendReorder` and `onReordered` options; parts `RowHandle`, `ColumnGrip`, `ReorderNotice`.
- **Column reordering.** `reorderColumns` adds drag grips to headers; the Columns menu gains Move earlier/later buttons and Reset columns. The order is saved with column visibility (new `{ v: 2, visibility, order }` storage format; the old one is still read).
- **Infinite scrolling** (`infinite`, optional `maxHeight`): the next page or cursor is appended as the user scrolls, with a Load more button fallback, a sticky header, and no address-bar change. Works with every pagination mode. Headless: `actions.loadMore()`, `state.infinite`, `state.loadingMore`; parts `InfiniteSentinel` and `LoadMore`; `messages` keys `loadMore`, `loadingMore`, `endOfResults`, `summaryLoaded`; `describeSummary` core helper; the `navigate` options gain `preserveUrl`.
- Documentation: examples (complete server and Vue/React pages), troubleshooting, compatibility matrix, upgrading and versioning policy, release procedure.
- Quality gates: Larastan (level 6) and Pint, with CI jobs; package verification script that packs the JS package and checks contents, export targets, framework isolation, Node imports (SSR-safe) and TypeScript resolution (`bundler` and `NodeNext`) in a clean project; Composer archive check.
- CI asserts that the Laravel matrix really resolves the Laravel major it claims to test.
- Complete built-in UI: select, multi-select, boolean, text and date-range filter controls, multi-sort with priority, per-column search, row selection with indeterminate header and selection bar, column picker, expandable rows, loading and empty states.
- Exported building blocks (`SearchBox`, `Filters`, `PageSize`, `ColumnPicker`, `BulkBar`, `Pagination`, `ExportLink`, `LiveStatus`, `DefaultCell`) and extension points (`cells`/`rowActions`/`toolbar`/`bulkActions`/`empty`/`renderExpanded` in React, matching slots in Vue).
- Typed cell display by column type (number, currency, date, boolean, badge, safe link) with locale formatting.
- i18n and theming: `messages`, `locale`, `dir`, `classNames`, `unstyled`, `--idt-*` CSS variables, light and dark schemes (`data-theme`), RTL-safe logical CSS.
- Accessibility: polite live region, `aria-selected`, labelled controls, focus rings.
- Headless layer: framework-neutral `DataTableController` (new `@anil-labs/inertia-datatable/core` entry) and `useDataTable` for Vue and React: debounced search/text filters, filters, multi-sort, pagination, `reset()`, loading state, row selection (controlled or not, `rowKey`), column visibility with optional SSR-safe storage (`browserStorage`, `memoryStorage`), partial-reload `only`, and a replaceable `navigate`.
- Built-in components are now made from the hooks and accept `preserveScroll`, `preserveState`, `replace`, `only`, `rowKey`, `navigate`; headers expose `aria-sort`, the table `aria-busy`.
- CSV export: `Column::exportable()` / `exportUsing()`, `DataTable::export()` (streamed in chunks, same base query and validated state as the table), `maxExportRows()` with HTTP 422 `ExportTooLargeException` before output, spreadsheet-formula neutralization, `export` config block.
- JS: `buildExportUrl()` and an optional `exportUrl` prop on both adapters.
- Column presentation: `description()`, `type()`, `align()`, `width()`, `hidden()`, `meta()`; labels accept translation keys and closures resolved at resolve time.
- `Column::value()`, `computed()` (refuses database-backed search/sort/filters) and `with()` (single, optionally constrained eager load).
- `DataTable::tapQuery()`, `mapRows()`, `rows()`, `onlyDeclaredColumns()`, `extra()`; `Column` and `DataTable` are macroable.
- `DataTable::make()` accepts hasMany/morphMany/hasOne relations; `DataTable::from()` with `Contracts\\TableDefinition` / `ConfiguresTable`.
- Additive column payload fields (`description`, `type`, `align`, `width`, `hidden`, `meta`) and optional `extra`; adapters skip hidden columns and apply alignment/width.
- Publishable `config/inertia-datatable.php` and auto-discovered service provider; the package still works without it.
- `DataTable::name()` (namespaced query keys for several tables per page), `keys()`, `defaultSort()`, `defaultFilters()`, `paginationMode('length'|'simple'|'cursor')`.
- Additive payload fields `name`, `keys`, `defaults`, `meta.mode`, `meta.has_more`, `meta.next_cursor`/`prev_cursor`, `state.cursor`.
- JS core: `buildVisitUrl`, `pageControls`; adapters use the server's key names, keep other tables' parameters, and support simple and cursor pagination.
- Multi-column sorting (`sort=name,-email`, `DataTable::maxSorts()`), `Column::sortUsing()` for relationship/custom sorts, and per-column search (`Column::columnSearchable()`, `column_search[col]`).
- Additive payload fields `state.sorts`, `state.column_search`, `columns[].column_searchable`.
- Filter strategies behind `Contracts\Filter`: select, multi-select, boolean, text, date range and custom (`Column::multiFilter()`, `booleanFilter()`, `textFilter()`, `dateRangeFilter()`, `filterUsing()`, `filter()`).
- Additive payload field `columns[].filter`; `state.filters` values may be arrays for multi-select and date-range filters.
- `DataTable::maxFilters()` limit for applied filters.
- Out-of-range pages are clamped to the last page.

[Unreleased]: https://github.com/anilkumarthakur60/inertia-datatable/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/anilkumarthakur60/inertia-datatable/releases/tag/v0.1.0
