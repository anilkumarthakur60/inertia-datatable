# Components, customization and theming

The built-in `DataTable` is composed from exported building blocks, so you can use it as is, tweak it, or assemble your own layout on top of [`useDataTable`](headless.md).

## The composed table

![The composed table in the light theme](/screenshots/table-light.png)

```tsx
<DataTable
    table={users}
    selectable
    columnPicker
    columnSearch
    exportUrl="/users/export"
    locale="de-DE"
    messages={{ empty: 'Keine Einträge' }}
/>
```

| Prop                                                      | Purpose                                                                                                                                                                                                                                                                       |
| --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `selectable`                                              | Checkbox column, indeterminate header checkbox and a selection bar                                                                                                                                                                                                            |
| `columnPicker`                                            | Menu to show or hide columns (Escape or an outside click closes it)                                                                                                                                                                                                           |
| `columnSearch`                                            | A funnel button in the header of every column that has a filter or is `columnSearchable()`. It opens a popover with that column's own control (text box, checkboxes, select, date range) and shows a dot while the column is filtered. The Filters sheet edits the same state |
| `exportUrl`                                               | CSV link carrying the current search, sort and filters                                                                                                                                                                                                                        |
| `selected`, `onSelectionChange` (Vue: `v-model:selected`) | Controlled selection                                                                                                                                                                                                                                                          |
| `storage`, `storageKey`                                   | Persist column visibility ([details](headless.md))                                                                                                                                                                                                                            |
| `messages`, `locale`, `dir`                               | [Text and direction](#text-locale-and-direction); every key is in the [messages reference](/reference/messages)                                                                                                                                                               |
| `classNames`, `unstyled`                                  | [Styling](#styling); every region is in the [class names reference](/reference/class-names)                                                                                                                                                                                   |
| `theme`, `colors`                                         | Light/dark/system scheme and one-table palette overrides                                                                                                                                                                                                                      |
| `expandToggle`, `expanded`, `renderExpanded`              | Show an expandable row below the main row                                                                                                                                                                                                                                     |
| `rowMenu`, `rowActions`                                   | Add a menu or custom action column                                                                                                                                                                                                                                            |
| `reorderColumns`, `rowNumbers`                            | Drag column headers or add a page-aware serial-number column                                                                                                                                                                                                                  |
| `sendEdit`, `onEdited`, `sendReorder`, `onReordered`      | Replace or observe save behavior                                                                                                                                                                                                                                              |
| `toolbar`, `bulkActions`, `cells`, `empty`                | React render props; use Vue slots for the same regions                                                                                                                                                                                                                        |
| Behavior options                                          | `debounce`, `preserveScroll`, `preserveState`, `replace`, `only`, `rowKey`, `navigate`, `infinite`, `maxHeight` ([details](headless.md))                                                                                                                                      |

**Filters live in a side sheet.** The toolbar has a **Filters** button (with a badge showing how many are active) that opens a modal panel sliding in from the end edge, in the style of shadcn's Sheet. Filter controls are rendered from the server's column definitions: select and boolean (dropdown), multi-select (checkboxes), text (debounced input) and date range (two date inputs). Changes apply immediately, so the table behind the overlay updates as you go; **Clear filters** removes them all and **Show results** closes the sheet. A `filterUsing()` filter renders as a dropdown over its allow-listed options (it reports the type `select`). A custom `Filter` class that returns any other `type()` has no generic control; render it yourself with `actions.setFilter(column, value)`. A table with no filterable columns shows no Filters button.

Layout: search, Filters and Reset on the left; your `toolbar` content, the export link and the Columns menu on the right; the table in a bordered, rounded container; and a footer with the result range (or "N of M row(s) selected." when rows are selected), a rows-per-page select, the page indicator and Previous/Next.

Sorting: click a header to cycle ascending, descending, off (the header shows an up/down/neutral icon). Shift+click adds a secondary sort, shown with its priority number. Headers carry `aria-sort`.

Status-style `badge` values get a color automatically for common names (`active`, `paid`, `completed` green; `suspended`, `failed`, `cancelled` red; `pending`, `invited`, `draft` amber). Every badge also has an `idt__badge--{value}` class for your own tones.

## Infinite scrolling

Add `infinite` (React) or `infinite` (Vue) to append the next page as the user scrolls instead of showing page controls:

```tsx
<DataTable table={users} infinite />                       // React: grows with the page
<DataTable table={users} infinite maxHeight="32rem" />     // scrolls inside the table, sticky header
```

```vue
<DataTable :table="users" infinite max-height="32rem" />
```

On the server nothing special is needed: every pagination mode works, and `paginationMode('simple')` or `'cursor'` skips the `COUNT(*)` query, which is the usual choice for long lists. Each request is an ordinary table request for the next page (or cursor).

How it behaves:

- A marker after the last row asks for the next page about 200px before it scrolls into view. A **Load more** button is shown too, for keyboard users and for browsers without `IntersectionObserver`; at the end it becomes "You have reached the end."
- The footer shows "Showing 20 of 45 results" (or "20 results" without a total) instead of the range, and the rows-per-page select and Previous/Next are hidden. The page size is what the server returns per request.
- **The address bar does not change** while you scroll (`preserveUrl`). Reloading the browser starts again from the first page, and Back does not restore the pages you scrolled through. This needs an Inertia version with `preserveUrl` (2.3 and 3.x have it); on older versions the URL becomes `?page=N`.
- Changing the search, a filter, the sort or the page size starts again from the first page. A scroll request always uses the query the server last applied, never half-typed text.
- Selection works across everything loaded: the header checkbox selects every loaded row, and selections survive while you keep loading. Give rows a stable key (the `rowKey` option, default `id`): rows that move between pages while new ones are inserted are de-duplicated by that key.
- Rows are held in memory, so very long sessions grow. If that matters, use paged mode.
- With `maxHeight`, the header stays visible while the body scrolls.

Headless users get `actions.loadMore()`, `state.infinite` and `state.loadingMore` ([details](headless.md)), and the parts `InfiniteSentinel` (render it inside your scroll container, after the table) and `LoadMore`.

## Reordering rows and columns

**Serial numbers.** `rowNumbers` adds a leading SN column. Numbers continue across pages (page 2 starts at 11), restart at 1 in `infinite` mode, and follow the on-screen order, including after a drag. The header text is the `rowNumber` message. Custom cells also receive `index` (0-based on the page) and `number`, so you can render your own:

```tsx
<DataTable table={users} rowNumbers />
<DataTable table={users} cells={{ name: ({ number, defaultContent }) => <>{number}. {defaultContent}</> }} />
```

Rows can be dragged into a saved order when the server calls `reorderable('position', $url)`, and columns can be dragged with the `reorderColumns` prop. See [Reordering rows and columns](reordering.md).

## Cell display

Cells are formatted from the column's `type`, using the table's `locale`:

| Type               | Display                                                                                                                       |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| `number`           | Locale number format; currency when `meta(['currency' => 'EUR'])` is set                                                      |
| `date`, `datetime` | Locale date (and time). Date-only values never shift a day because of time zones                                              |
| `boolean`          | Yes / No (translatable); `1`, `0`, `true`, `false` accepted                                                                   |
| `badge`            | A `<span>` with a `idt__badge--{slug}` modifier class for per-value colors                                                    |
| `link`             | A link, only for `http(s):`, `mailto:`, `tel:` and relative URLs; other values (including `javascript:`) render as plain text |

Anything unparseable falls back to the raw value, never an error. Values are always rendered as text, never as HTML.

## Extension points

| What                  | React                                                          | Vue                                         |
| --------------------- | -------------------------------------------------------------- | ------------------------------------------- |
| One column's cell     | `cells={ { name: ({ row, value, defaultContent }) => ... } }`  | slot `cell-name` (`{ row, value, column }`) |
| Row buttons           | `rowActions={(row, { state, actions }) => ...}`                | slot `row-actions`                          |
| Expandable row        | `expanded={(row) => bool}` and `renderExpanded={(row) => ...}` | prop `expanded` and slot `expanded`         |
| Empty state           | `empty={<p>…</p>}`                                             | slot `empty`                                |
| Extra toolbar content | `toolbar={({ state, actions }) => ...}`                        | slot `toolbar`                              |
| Selection bar buttons | `bulkActions={({ state, actions }) => ...}`                    | slot `bulk-actions`                         |

```vue
<DataTable :table="users" selectable v-model:selected="ids">
  <template #cell-name="{ row, value }"><strong>{{ value }}</strong></template>
  <template #row-actions="{ row }"><a :href="`/users/${row.id}`">Edit</a></template>
  <template #bulk-actions><button @click="archive(ids)">Archive</button></template>
</DataTable>
```

## Building blocks

Both adapters export the parts the table is made of: `SearchBox`, `FiltersSheet` (the button plus the sheet), `Filters` (just the stacked filter fields, usable anywhere), `Sheet` (a general modal side panel), `ClearButton`, `ColumnPicker`, `ExportLink`, `BulkBar`, `Summary` (footer text), `PageSize`, `Pagination` (page indicator and Previous/Next), `InfiniteSentinel` and `LoadMore` (infinite mode), `RowHandle`, `ColumnGrip` and `ReorderNotice` ([reordering](reordering.md)), `LiveStatus`, `DefaultCell` and `Icon`. Each takes a `ui` object (`{ state, actions, t, cx, locale }`); build it from `useDataTable` plus `createTranslator`, `resolveMessages` and `createClassResolver` from the core. Use them to lay out your own table while keeping the built-in controls.

## Text, locale and direction

![The table with French labels and French date formats](/screenshots/french.png)

Every built-in string is in `messages` (all 73 keys are listed in the [messages reference](/reference/messages)); override any subset and the rest stay English:

```ts
<DataTable messages={{ previous: 'Zurück', next: 'Weiter', summary: '{from}–{to} von {total}' }} locale="de-DE" />
```

- Placeholders use `{name}` and are inserted as text, never markup; numbers are formatted for `locale`.
- `locale` (BCP 47) drives number, currency and date formatting; an invalid locale falls back to the runtime default.
- `dir="rtl"` flips the layout; the stylesheet uses logical properties (`margin-inline-start`, `text-align: start`).
- Column labels and descriptions come from the server: translate them in PHP (`label(fn () => __('Name'))`).

The full key list is `defaultMessages` in `@anil-labs/inertia-datatable/core`.

## Styling

![The table in the dark theme with a purple brand color set through the colors prop](/screenshots/table-dark-brand.png)

**CSS variables.** Override on `.idt` or any ancestor:

```css
.idt {
    --idt-accent: #7c3aed;
    --idt-radius: 0.75rem;
    --idt-surface: #fffbeb;
}
```

Variables: `--idt-text`, `--idt-muted`, `--idt-surface`, `--idt-border`, `--idt-border-strong`, `--idt-header-bg`, `--idt-hover`, `--idt-row-selected`, `--idt-badge-bg`, `--idt-bulk-bg`, `--idt-bulk-border`, `--idt-primary` and `--idt-primary-text` (primary buttons and the filter badge), `--idt-accent` (links), `--idt-ring` (focus ring), `--idt-overlay` (sheet backdrop), `--idt-shadow`, `--idt-radius`, `--idt-danger` / `--idt-danger-bg` / `--idt-danger-text` (errors and destructive buttons), and `--idt-ok-text` / `--idt-warn-text` / `--idt-bad-text` (status badge tones). The defaults follow shadcn's neutral (zinc) palette.

**Matching an existing shadcn theme.** Point the variables at your design tokens so the table follows your theme (and its dark mode) automatically:

```css
.idt {
    --idt-text: var(--foreground);
    --idt-muted: var(--muted-foreground);
    --idt-surface: var(--background);
    --idt-border: var(--border);
    --idt-border-strong: var(--input);
    --idt-hover: var(--accent);
    --idt-primary: var(--primary);
    --idt-primary-text: var(--primary-foreground);
    --idt-ring: var(--ring);
}
```

This assumes your tokens are complete colors (as in current shadcn with Tailwind v4). If they are bare HSL triplets, wrap each in `hsl(...)`. This mapping has not been tried in a shadcn app.

**Light and dark.** By default (`theme="auto"`) the table follows your app: it is dark inside an element with the `.dark` class or `data-theme="dark"` (the shadcn/Tailwind convention, usually on `<html>`) and light otherwise. It does not follow the operating system unless you ask:

| `theme`          | Result                                                            |
| ---------------- | ----------------------------------------------------------------- |
| `auto` (default) | Follows the app: `.dark` or `[data-theme="dark"]` on any ancestor |
| `light` / `dark` | Always that scheme, whatever the app does                         |
| `system`         | Follows `prefers-color-scheme` and ignores the app                |

```tsx
<DataTable table={users} theme="dark" />
```

**Colors from props.** `colors` overrides palette entries for one table (any CSS color); it applies in both schemes, so it suits brand colors that work on light and dark:

```tsx
<DataTable table={users} colors={{ primary: '#7c3aed', primaryText: '#fff', accent: '#7c3aed' }} />
```

Keys: `text`, `muted`, `surface`, `border`, `borderStrong`, `headerBg`, `hover`, `rowSelected`, `primary`, `primaryText`, `accent`, `ring`, `danger`, `dangerBg`. Values containing `;`, braces, comments, `url(` or `@import` are ignored. For different colors per scheme, set the `--idt-*` variables in CSS under `.dark` instead (below).

**`classNames`.** Add your own classes to any region (`root`, `toolbar`, `search`, `button`, `buttonPrimary`, `buttonGhost`, `input`, `sheet`, `sheetOverlay`, `field`, `table`, `headerCell`, `sortButton`, `row`, `rowSelected`, `cell`, `badge`, `footer`, `pagination`, and more; the full list is in the [class names reference](/reference/class-names)):

```tsx
<DataTable classNames={{ table: 'min-w-full text-sm', button: 'rounded border px-2' }} />
```

**`unstyled`.** Drops every default class (and you skip importing the stylesheet) so `classNames` is the only styling, which suits Tailwind or a design system. The visually-hidden class stays, because it is functional.

## Accessibility

- Sortable headers expose `aria-sort`; the table root sets `aria-busy` while loading.
- A polite live region announces "Loading results" and the result count after each change (not on the first render).
- Every control has a label (visually hidden where there is no visible text); the header checkbox is indeterminate for partial selection; the column picker is keyboard-operable and closes on Escape.
- The filter sheet is a modal dialog (`role="dialog"`, `aria-modal`, labelled and described): focus moves into it on open, Tab and Shift+Tab stay inside, Escape or a click on the overlay closes it, page scrolling is locked while it is open, and focus returns to the Filters button on close. The slide-in animation is skipped under `prefers-reduced-motion`.
- The sheet is rendered inside the table's root with `position: fixed` (no portal, so it works with server rendering and keeps the theme variables). If an ancestor of the table has a CSS `transform`, `filter` or `perspective`, the sheet will be positioned relative to that ancestor instead of the viewport.
- Focus rings are on by default for buttons and links.
