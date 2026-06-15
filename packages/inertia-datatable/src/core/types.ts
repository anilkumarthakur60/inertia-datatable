export type FilterOption = {
  value: string
  label: string
}

export type FilterValue = string | string[] | { from?: string; to?: string }

export type DataTableFilter =
  | { type: 'select' | 'multi_select' | 'boolean'; options: FilterOption[] }
  | { type: 'text'; mode: 'contains' | 'starts_with' | 'equals'; max_length: number }
  | { type: 'date_range' }

export type DataTableColumn = {
  key: string
  label: string
  description: string | null
  /** Display hint: text, number, date, datetime, boolean, badge, link, or a consumer-defined type. */
  type: string
  align: 'start' | 'center' | 'end'
  /** CSS width hint such as "8rem" or "20%". */
  width: string | null
  /** Hidden by default; the row data is still present. */
  hidden: boolean
  /** Consumer-defined serializable data passed through from `Column::meta()`. */
  meta: Record<string, unknown>
  searchable: boolean
  column_searchable: boolean
  sortable: boolean
  filterable: boolean
  /** Options of select-like filters. Kept for backwards compatibility; prefer `filter`. */
  options: FilterOption[]
  filter: DataTableFilter | null
  /** Present when the column is editable in place (`Column::editable()` and friends). */
  edit?: { type: 'text' | 'number' | 'date' | 'select' | 'toggle'; options: FilterOption[] } | null
}

export type DataTableSort = {
  column: string
  direction: 'asc' | 'desc'
}

export type DataTableKeys = {
  search: string
  sort: string
  direction: string
  filters: string
  page: string
  per_page: string
  column_search: string
  cursor: string
}

export type DataTableDefaults = {
  sorts: DataTableSort[]
  filters: Record<string, FilterValue>
  per_page: number
}

/** One entry of the per-row action menu. Give `onSelect` or `href`. */
export type RowMenuItem = {
  label: string
  onSelect?: () => void | Promise<void>
  href?: string
  /** Style as dangerous (for delete and similar). */
  destructive?: boolean
  /** Ask first: `true` shows a generic prompt, a string shows that question. */
  confirm?: boolean | string
  disabled?: boolean
  /** Draw a divider instead of an item. */
  separator?: boolean
}

export type DataTableMeta = {
  mode: 'length' | 'simple' | 'cursor'
  /** Null in cursor mode. */
  current_page: number | null
  from: number | null
  /** Null unless mode is 'length'. */
  last_page: number | null
  path: string
  per_page: number
  to: number | null
  /** Null unless mode is 'length'. */
  total: number | null
  has_more: boolean
  /** Cursor mode only. */
  next_cursor?: string | null
  prev_cursor?: string | null
}

export type DataTableState = {
  search: string
  sort: string
  /** Direction of the first sort key. */
  direction: 'asc' | 'desc'
  per_page: number
  page: number
  filters: Record<string, FilterValue>
  /** All active sort keys in priority order; `sort`/`direction` mirror the first. */
  sorts: DataTableSort[]
  column_search: Record<string, string>
  /** Opaque cursor (cursor pagination only). */
  cursor: string
}

export type DataTablePayload<Row extends object = Record<string, unknown>> = {
  /** Table name when the server namespaced its query-string keys. */
  name?: string | null
  /** Query-string key names this table reads. Defaults apply when absent (older servers). */
  keys?: DataTableKeys
  /** Server-declared defaults; used to keep URLs short and to reset state. */
  defaults?: DataTableDefaults
  data: Row[]
  meta: DataTableMeta
  per_page_options: number[]
  /** Present when the server enabled `reorderable()`: the position column and the endpoint that saves a move. */
  reorder?: { column: string; url: string } | null
  /** Present when the server enabled `editable()`: the endpoint that saves one cell. */
  edit?: { url: string } | null
  /** Application-defined data from `DataTable::extra()`. */
  extra?: Record<string, unknown>
  columns: DataTableColumn[]
  state: DataTableState
}

/** A row identifier used for selection. */
export type RowKey = string | number

export type NavigateOptions = {
  preserveState: boolean
  preserveScroll: boolean
  replace: boolean
  /** Partial-reload prop names. */
  only?: string[]
  /** Keep the address bar unchanged (used when appending pages in infinite mode). Ignored by Inertia versions that lack it. */
  preserveUrl?: boolean
  onStart?: () => void
  onFinish?: () => void
}

/** Performs a table navigation. The default uses the Inertia router; replace it for tests or custom routing. */
export type Navigator = (url: string, options: NavigateOptions) => void

/** Behavior options shared by the headless hooks and the composed components. */
export type DataTableBehavior<Row extends object = Record<string, unknown>> = {
  /** Milliseconds to wait after typing before navigating (search, text filters, column search). Default 300. */
  debounce?: number
  /** Default true. */
  preserveScroll?: boolean
  /** Default true. */
  preserveState?: boolean
  /** Default true: table changes replace the history entry instead of adding one. */
  replace?: boolean
  /** Partial reload: only these Inertia props are refreshed. */
  only?: string[]
  /**
   * Infinite loading: `loadMore()` appends the next page (or cursor) to the rows instead of replacing them.
   * Works with every pagination mode; `simple` and `cursor` avoid the count query.
   */
  infinite?: boolean
  /** Replaces how a row move is saved (default: JSON POST with Laravel's XSRF token). Reject to signal failure. */
  sendReorder?: import('./reorder.js').ReorderSender
  /** Called after the server accepted a move, with the keys of the visible rows in their new order. */
  onReordered?: (keys: RowKey[]) => void
  /** Replaces how a cell edit is saved (default: JSON POST with Laravel's XSRF token). Throw an `EditError` to signal failure. */
  sendEdit?: import('./edit.js').EditSender
  /** Called after the server accepted an edit. */
  onEdited?: (event: {
    key: RowKey
    column: string
    value: unknown
    row: Record<string, unknown> | undefined
  }) => void
  /** Row key for selection: a property path (default `id`) or a function. */
  rowKey?: string | ((row: Row) => RowKey)
  /** Replaces the Inertia router for navigation. */
  navigate?: Navigator
}

/** Presentation options shared by the composed components. */
export type DataTableUiOptions = {
  /** Override any built-in string (partial). */
  messages?: Partial<import('./messages.js').DataTableMessages>
  /** BCP 47 locale for number and date formatting, e.g. `fr-FR`. Default: the runtime's locale. */
  locale?: string
  /** Extra classes per region. */
  classNames?: import('./classes.js').DataTableClassNames
  /** Drop every default class so you can style from scratch; `classNames` still apply. */
  unstyled?: boolean
  /** Show a checkbox column and the selection bar. */
  selectable?: boolean
  /** Show the column visibility picker. */
  columnPicker?: boolean
  searchPlaceholder?: string
  /**
   * Color scheme. `auto` (default) follows the app: dark inside `.dark` or `[data-theme="dark"]`, light
   * otherwise. `light` and `dark` force one; `system` follows the operating system.
   */
  theme?: 'auto' | 'light' | 'dark' | 'system'
  /** Override palette colors for this table (any CSS color). Applies in both schemes; see `colorVariables`. */
  colors?: import('./theme.js').DataTableColors
  /** Show a grip in every column header so users can drag columns into their preferred order (saved with `storage`). */
  reorderColumns?: boolean
  /** Add a leading serial-number (SN) column. Numbers continue across pages and follow the on-screen order. */
  rowNumbers?: boolean
  /** Infinite mode: a CSS max-height (e.g. `32rem`) makes the body scroll inside the table with a sticky header. */
  maxHeight?: string
  /** Text direction for the table root. */
  dir?: 'ltr' | 'rtl' | 'auto'
  /** URL of your CSV export route; renders an export link carrying the current search, sort and filters. */
  exportUrl?: string
}

export type DataTableProps<Row extends object = Record<string, unknown>> = DataTableBehavior<Row> &
  DataTableUiOptions & {
    table: DataTablePayload<Row>
  }
