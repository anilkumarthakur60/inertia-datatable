# Changelog

All notable changes are documented here. This project follows [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Fixed

- Search on PostgreSQL is now case-insensitive and works on non-text columns (it used a case-sensitive `LIKE` that failed on integer columns). SQLite and MySQL are unchanged.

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

### Changed

- **Theme audit.** Status badges and destructive buttons now follow the app's scheme and the `theme` prop (they used to follow only the operating system). A forced `theme` (`light`, `dark`, `system`) now paints its own background so the toolbar and footer stay readable inside a differently themed app, and the switch's off state meets 3:1 contrast. The light theme's focus ring is darker (`--idt-ring` `#71717a`, 4.8:1 on white; it was 2.6:1). New variables `--idt-danger-text`, `--idt-ok-text`, `--idt-warn-text`, `--idt-bad-text`.
- **Column filters moved into the header.** `columnSearch` now shows a funnel button in each filterable header that opens that column's filter in a popover, with a dot when active. The extra search row under the header is gone, and select, multi-select, boolean and date-range filters are reachable from the header too. New `ColumnFilter` part, `funnel` icon, `columnFilter` message and `columnFilter*` class keys.
- **Light and dark now follow the app, not the operating system.** The default `theme="auto"` is dark inside `.dark` or `[data-theme="dark"]`. Previously only `prefers-color-scheme` was used, which showed a dark table inside a light app. Use `theme="system"` for the old behavior.
- **UI redesign in the style of shadcn/ui.** Neutral zinc palette, bordered rounded table, outline/ghost/primary buttons, icon sort indicators, a custom select, toned status badges, and light and dark themes. The `--idt-*` variables keep their names; the defaults changed, and new ones were added (`--idt-hover`, `--idt-primary`, `--idt-primary-text`, `--idt-ring`, `--idt-overlay`).
- **Filters moved into a side sheet** opened by a Filters button with an active-count badge (modal dialog with focus trap, Escape/overlay close and focus return). Filters no longer render inline in the toolbar.
- Footer restructured: result range or "N of M row(s) selected.", rows per page, page indicator and Previous/Next. The `Pagination` building block now renders only the page indicator and buttons; the range text is the new `Summary` part and `PageSize` sits in the footer. Export and Columns moved to the right of the toolbar.
- New building blocks `FiltersSheet`, `Sheet`, `Summary` and `Icon`; new `classNames` regions, `messages` keys (`filters`, `filtersTitle`, `filtersDescription`, `showResults`, `close`, `selectionSummary`) and snapshot field `activeFilters`; core exports `icons`, `focusableIn` and `trapTab`.
- `DataTablePayload<Row>`, `useDataTable` and the components now accept any object row type, including TypeScript `interface`s (previously only types assignable to `Record<string, unknown>`).
- Type declarations now ship under `dist/types/` with explicit `.js` import extensions, so TypeScript resolves them under `moduleResolution` `bundler` and `NodeNext` (previously the `core` declarations collided with the `core.js` bundle).
- Clicking a sortable header now cycles ascending, descending, then off (Shift+click adds a secondary sort); previously it only toggled between ascending and descending.
- Internal restructure: state resolution and query application moved into `State/`, `Query/` and `Support/` (internal, not public API).
- JS package: framework-neutral code moved to `src/core`; CSS is built to `dist/style.css`; Vue declarations are generated.
