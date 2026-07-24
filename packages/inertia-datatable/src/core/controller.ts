import { getCellValue } from './cell.js'
import { deepEqual } from './equal.js'
import { cellId, coerceEditValue, defaultEditSender, EditError, isCellEditable } from './edit.js'
import { defaultReorderSender, moveRelative, type MovePosition } from './reorder.js'
import { pageControls, type PageControls, type PageTarget } from './pagination.js'
import { buildVisitUrl, currentSorts } from './query.js'
import { addKeys, pageSelection, removeKeys, toggleKey, type PageSelection } from './selection.js'
import type { PreferenceStorage } from './storage.js'
import type {
  DataTableBehavior,
  DataTableColumn,
  DataTablePayload,
  DataTableSort,
  FilterValue,
  Navigator,
  RowKey,
} from './types.js'

export type ControllerOptions<Row extends object = Record<string, unknown>> = DataTableBehavior<Row> & {
  /** Performs navigation (required here; the framework adapters supply the Inertia router). */
  navigate: Navigator
  /** Controlled selection: when provided, the consumer owns the selected keys. */
  selected?: readonly RowKey[]
  /** Called whenever the selection changes (controlled or not). */
  onSelectionChange?: (keys: RowKey[]) => void
  /** Persist column visibility here. Disabled unless provided. */
  storage?: PreferenceStorage | null
  /** Storage key. Default: `inertia-datatable:{table name or "default"}:columns`. */
  storageKey?: string
  /** Returns the current `location.search`; used to keep other tables' parameters. Default reads `window`. */
  getLocationSearch?: () => string
}

/** A row being picked up for reordering: `from` and `to` are indexes into `rows`. Nothing moves until it is dropped. */
export type RowMove = { key: RowKey; from: number; to: number; source: 'pointer' | 'keyboard' }

/** A column being moved: `from` and `to` are indexes into `visibleColumns`. */
export type ColumnMove = { key: string; from: number; to: number; source: 'pointer' | 'keyboard' }

export type EditState = {
  /** The server enabled `editable()` for this table. */
  available: boolean
  /** Cells being saved (see `cellId`). */
  pending: string[]
  /** Cells whose last save failed, with the message to show. */
  errors: Record<string, string>
  /** Cells that were just saved (cleared after a moment). */
  saved: string[]
}

export type ReorderState = {
  /** The server enabled `reorderable()` for this table. */
  available: boolean
  /** Rows can be dragged now: available, and the table is sorted by the position column, ascending. */
  enabled: boolean
  /** The position column's key, when available. */
  column: string | null
  move: RowMove | null
  /** A move is being saved. */
  saving: boolean
  /** The last move could not be saved and the old order was restored. */
  failed: boolean
  /** What just happened, for announcements. */
  event: { type: 'dropped' | 'cancelled'; position: number; total: number } | null
}

export type DataTableSnapshot<Row extends object = Record<string, unknown>> = {
  table: DataTablePayload<Row>
  rows: Row[]
  /** Every column, hidden or not. */
  columns: DataTableColumn[]
  /** Columns the user currently sees (server `hidden` defaults plus the user's choices). */
  visibleColumns: DataTableColumn[]
  columnVisibility: Record<string, boolean>
  /** The user's column order (keys); empty means the server's order. */
  columnOrder: string[]
  /** The user changed column order or visibility, so there is something to reset. */
  columnsCustomized: boolean
  columnMove: ColumnMove | null
  reorder: ReorderState
  edit: EditState
  /** Text in the search box; may be ahead of `table.state.search` while the debounce is pending. */
  search: string
  filters: Record<string, FilterValue>
  columnSearch: Record<string, string>
  sorts: DataTableSort[]
  /** True while a navigation started by this table is in flight. */
  loading: boolean
  /** True when rows accumulate across pages (`infinite` option). */
  infinite: boolean
  /** True while a `loadMore()` request is in flight. */
  loadingMore: boolean
  /** True once this table has started a navigation (used to avoid announcing the initial render). */
  hasNavigated: boolean
  selected: RowKey[]
  /** Keys of the rows on this page (rows without a usable key are skipped). */
  rowKeys: RowKey[]
  pageSelection: PageSelection
  pages: PageControls
  /** Number of columns that currently have a filter (not counting per-column search). */
  activeFilters: number
  /** True when the server-applied state equals the server defaults (nothing to reset). */
  isDefault: boolean
}

type Patch = PageTarget & {
  search?: string
  sorts?: DataTableSort[]
  perPage?: number
  filters?: Record<string, FilterValue>
  columnSearch?: Record<string, string>
}

function isEmptyFilter(value: FilterValue | null | undefined): boolean {
  if (value === null || value === undefined || value === '') return true
  if (Array.isArray(value)) return value.length === 0
  if (typeof value === 'object') return !value.from && !value.to
  return false
}

function defaultLocationSearch(): string {
  return typeof window === 'undefined' ? '' : window.location.search
}

/**
 * Framework-neutral table behavior: debounced search, sorting, filters, pagination, selection,
 * column visibility and navigation. The Vue and React hooks are thin wrappers around it, and it can
 * be used directly (tests, Storybook, other frameworks) by supplying a `navigate` function.
 *
 * Public members are arrow functions, so they can be destructured and passed as callbacks.
 */
export class DataTableController<Row extends object = Record<string, unknown>> {
  private table: DataTablePayload<Row>

  private options: ControllerOptions<Row>

  private readonly listeners = new Set<() => void>()

  private cached: DataTableSnapshot<Row> | null = null

  private search: string

  private filters: Record<string, FilterValue>

  private columnSearch: Record<string, string>

  private visibility: Record<string, boolean> = {}

  private order: string[] = []

  private move: RowMove | null = null

  private columnMove: ColumnMove | null = null

  private optimistic: Row[] | null = null

  private saving = false

  private failed = false

  private reorderEvent: ReorderState['event'] = null

  // Cell edits: values shown before the server answers (and the server's saved row after), by row key.
  private overrides = new Map<RowKey, Record<string, unknown>>()

  private editPending = new Set<string>()

  private editErrors = new Map<string, string>()

  private editSaved = new Set<string>()

  private internalSelection: RowKey[] = []

  private loading = false

  private hasNavigated = false

  private moreInFlight = false

  // Rows accumulated across pages, and what they were accumulated for.
  private loaded: Row[] = []

  private lastPage: number | null = null

  private nextCursor: string | null = null

  private accumulatedFor: Record<string, unknown> = {}

  private readonly timers = new Map<string, ReturnType<typeof setTimeout>>()

  private loadedStorageKey: string | null = null

  constructor(table: DataTablePayload<Row>, options: ControllerOptions<Row>) {
    this.table = table
    this.options = options
    this.search = table.state.search
    this.filters = { ...table.state.filters }
    this.columnSearch = { ...(table.state.column_search ?? {}) }
    this.resetAccumulation(table)
    this.loadVisibility()
  }

  // --- subscription ---------------------------------------------------------

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => void this.listeners.delete(listener)
  }

  /** Stable until something changes, so it is safe as a store snapshot. */
  getSnapshot = (): DataTableSnapshot<Row> => {
    this.cached ??= this.buildSnapshot()
    return this.cached
  }

  /** Cancel pending debounced navigations. Call when the owning component unmounts. */
  dispose = (): void => {
    this.timers.forEach((timer) => clearTimeout(timer))
    this.timers.clear()
  }

  // --- synchronization with props ------------------------------------------

  /**
   * Adopt a new server payload. Local input (search text, filters) is only replaced when the server's
   * value changed, so typing is never overwritten by an unrelated update. Pass `notify` outside render.
   */
  setTable = (table: DataTablePayload<Row>, notify = false): void => {
    if (table === this.table) return

    const previous = this.table
    this.table = table
    this.move = null
    this.overrides.clear() // a fresh payload from the server is the truth

    // A moved-but-unrefreshed order is kept only while the server still describes the same query and rows.
    if (
      this.optimistic &&
      (!deepEqual(this.queryOf(previous), this.queryOf(table)) ||
        !deepEqual(this.rowKeysOf(previous.data), this.rowKeysOf(table.data)))
    ) {
      this.optimistic = null
    }

    if (previous.state.search !== table.state.search) this.search = table.state.search
    if (!deepEqual(previous.state.filters, table.state.filters)) this.filters = { ...table.state.filters }
    if (!deepEqual(previous.state.column_search, table.state.column_search)) {
      this.columnSearch = { ...(table.state.column_search ?? {}) }
    }

    this.absorb(table)

    // Uncontrolled selection keeps only rows that are still shown.
    if (this.options.selected === undefined && this.internalSelection.length > 0) {
      const present = new Set(this.rowKeysOf(this.currentRows()))
      const kept = this.internalSelection.filter((key) => present.has(key))
      if (kept.length !== this.internalSelection.length) {
        this.internalSelection = kept
        const onChange = this.options.onSelectionChange
        if (onChange) queueMicrotask(() => onChange(kept))
      }
    }

    this.loadVisibility()
    this.invalidate(notify)
  }

  /** Update behavior options (called on every render by the hooks). */
  setOptions = (options: ControllerOptions<Row>, notify = false): void => {
    this.options = options
    this.loadVisibility()
    this.invalidate(notify)
  }

  // --- search, filters, sort, pagination -----------------------------------

  setSearch = (text: string): void => {
    this.search = text
    this.invalidate(true)
    this.schedule('search', () => {
      if (this.search !== this.table.state.search) this.visit({})
    })
  }

  /** Navigate now with the current search text (for example on Enter). */
  flushSearch = (): void => {
    if (this.search !== this.table.state.search) this.visit({})
  }

  /**
   * Set or clear (null, '', empty list or range) one column's filter. Text filters wait for the
   * debounce; every other filter type navigates immediately.
   */
  setFilter = (column: string, value: FilterValue | null): void => {
    const next = { ...this.filters }
    if (isEmptyFilter(value)) delete next[column]
    else next[column] = value as FilterValue
    this.filters = next
    this.invalidate(true)

    if (this.table.columns.find((candidate) => candidate.key === column)?.filter?.type === 'text') {
      this.schedule('filters', () => this.visit({ filters: this.filters }))
    } else {
      this.visit({ filters: next })
    }
  }

  /** Remove every filter and per-column search. */
  clearFilters = (): void => {
    this.filters = {}
    this.columnSearch = {}
    this.invalidate(true)
    this.visit({ filters: {}, columnSearch: {} })
  }

  setColumnSearch = (column: string, text: string): void => {
    const next = { ...this.columnSearch }
    if (text === '') delete next[column]
    else next[column] = text
    this.columnSearch = next
    this.invalidate(true)
    this.schedule('column_search', () => this.visit({ columnSearch: this.columnSearch }))
  }

  /**
   * Cycle a sortable column: ascending, descending, then off. Without `multi` the column replaces any
   * other sort; with `multi` (for example Shift+click) it is added to or updated in the sort list.
   */
  toggleSort = (column: string, multi = false): void => {
    if (!this.table.columns.find((candidate) => candidate.key === column)?.sortable) return

    const sorts = currentSorts(this.table.state)
    const existing = sorts.find((sort) => sort.column === column)
    const direction: DataTableSort['direction'] | null = !existing
      ? 'asc'
      : existing.direction === 'asc'
        ? 'desc'
        : null

    let next: DataTableSort[]
    if (!multi) {
      next = direction ? [{ column, direction }] : []
    } else if (!direction) {
      next = sorts.filter((sort) => sort.column !== column)
    } else {
      next = existing
        ? sorts.map((sort) => (sort.column === column ? { column, direction } : sort))
        : [...sorts, { column, direction }]
    }

    this.visit({ sorts: next })
  }

  setSorts = (sorts: DataTableSort[]): void => this.visit({ sorts })

  setPerPage = (perPage: number): void => {
    if (this.table.per_page_options.includes(perPage)) this.visit({ perPage })
  }

  /** Go to a page or cursor, usually `state.pages.next` / `state.pages.previous`. */
  goTo = (target: PageTarget): void => this.visit(target)

  /**
   * Infinite mode: request the next page (or cursor) and append its rows. Does nothing while a request is
   * in flight, when there is no next page, or when `infinite` is off. It uses the server-applied search,
   * sort and filters, never half-typed local input, so a scroll cannot change the query.
   */
  loadMore = (): void => {
    if (!this.options.infinite || this.moreInFlight || this.loading) return

    const next = pageControls(this.table.meta)
    if (!next.canNext) return

    this.moreInFlight = true
    this.invalidate(true)
    this.visit(
      {
        ...next.next,
        search: this.table.state.search,
        filters: this.table.state.filters,
        columnSearch: this.table.state.column_search ?? {},
      },
      true,
    )
  }

  /** Back to the server defaults: no search, default sort and filters, default page size, selection cleared. */
  reset = (): void => {
    const defaults = this.table.defaults
    this.search = ''
    this.filters = { ...(defaults?.filters ?? {}) }
    this.columnSearch = {}
    this.setSelected([])
    this.invalidate(true)
    this.visit({
      search: '',
      sorts: defaults?.sorts ?? [],
      perPage: defaults?.per_page ?? this.table.state.per_page,
      filters: this.filters,
      columnSearch: {},
    })
  }

  // --- selection -------------------------------------------------------------

  /** The row's selection key, or undefined when it has none. */
  getRowKey = (row: Row): RowKey | undefined => {
    const option = this.options.rowKey ?? 'id'
    const value = typeof option === 'function' ? option(row) : getCellValue(row, option)
    return typeof value === 'string' || typeof value === 'number' ? value : undefined
  }

  isSelected = (key: RowKey): boolean => this.selectedKeys().includes(key)

  setSelected = (keys: RowKey[]): void => {
    if (this.options.selected === undefined) {
      this.internalSelection = keys
      this.invalidate(true)
    }
    this.options.onSelectionChange?.(keys)
  }

  toggleRow = (key: RowKey): void => this.setSelected(toggleKey(this.selectedKeys(), key))

  /** Select every row on this page, or unselect them if they are all selected. */
  togglePage = (): void => {
    const keys = this.rowKeysOf(this.currentRows())
    const selected = this.selectedKeys()
    this.setSelected(
      pageSelection(selected, keys) === 'all' ? removeKeys(selected, keys) : addKeys(selected, keys),
    )
  }

  clearSelection = (): void => this.setSelected([])

  // --- column visibility -----------------------------------------------------

  setColumnVisible = (column: string, visible: boolean): void => {
    if (!this.table.columns.some((candidate) => candidate.key === column)) return
    this.visibility = { ...this.visibility, [column]: visible }
    this.saveVisibility()
    this.invalidate(true)
  }

  toggleColumn = (column: string): void => {
    const current = this.getSnapshot().columnVisibility[column]
    if (current !== undefined) this.setColumnVisible(column, !current)
  }

  /** Forget the user's choices (visibility and order) and return to the server's defaults. */
  resetColumns = (): void => {
    this.visibility = {}
    this.order = []
    this.columnMove = null
    this.saveVisibility()
    this.invalidate(true)
  }

  // --- column order -----------------------------------------------------------

  /** Columns in the user's order: saved keys first, then any others in the server's order. */
  private orderedColumns(): DataTableColumn[] {
    const columns = this.table.columns
    if (this.order.length === 0) return columns
    const byKey = new Map(columns.map((column) => [column.key, column]))
    const ordered = this.order.flatMap((key) => (byKey.has(key) ? [byKey.get(key) as DataTableColumn] : []))
    const seen = new Set(ordered.map((column) => column.key))
    return [...ordered, ...columns.filter((column) => !seen.has(column.key))]
  }

  private visibleOrdered(): DataTableColumn[] {
    return this.orderedColumns().filter((column) => this.visibility[column.key] ?? !column.hidden)
  }

  private placeColumn(key: string, target: string, position: MovePosition): void {
    const keys = this.orderedColumns().map((column) => column.key)
    const next = moveRelative(keys, (item) => item, key, target, position)
    if (next.every((item, index) => item === keys[index])) return
    this.order = next
    this.saveVisibility()
  }

  /** Move a column one place earlier (-1) or later (+1) among all columns, hidden ones included. */
  moveColumn = (key: string, delta: number): void => {
    const keys = this.orderedColumns().map((column) => column.key)
    const from = keys.indexOf(key)
    const target = keys[from + delta]
    if (from === -1 || target === undefined) return
    this.placeColumn(key, target, delta > 0 ? 'after' : 'before')
    this.invalidate(true)
  }

  startColumnMove = (key: string, source: 'pointer' | 'keyboard' = 'keyboard'): void => {
    const from = this.visibleOrdered().findIndex((column) => column.key === key)
    if (from === -1) return
    this.columnMove = { key, from, to: from, source }
    this.invalidate(true)
  }

  moveColumnTo = (index: number): void => {
    const move = this.columnMove
    if (!move) return
    const to = Math.max(0, Math.min(this.visibleOrdered().length - 1, index))
    if (to === move.to) return
    this.columnMove = { ...move, to }
    this.invalidate(true)
  }

  moveColumnBy = (delta: number): void => {
    if (this.columnMove) this.moveColumnTo(this.columnMove.to + delta)
  }

  cancelColumnMove = (): void => {
    if (!this.columnMove) return
    this.columnMove = null
    this.invalidate(true)
  }

  commitColumnMove = (): void => {
    const move = this.columnMove
    if (!move) return
    this.columnMove = null
    const target = this.visibleOrdered()[move.to]
    if (target && move.to !== move.from)
      this.placeColumn(move.key, target.key, move.to > move.from ? 'after' : 'before')
    this.invalidate(true)
  }

  // --- row reordering -----------------------------------------------------------

  private reorderEnabled(): boolean {
    const reorder = this.table.reorder
    if (!reorder) return false
    const sorts = currentSorts(this.table.state)
    return sorts.length === 1 && sorts[0]?.column === reorder.column && sorts[0].direction === 'asc'
  }

  /** Pick a row up. Rows only move when it is dropped; `moveTo`/`moveBy` choose where. */
  startMove = (key: RowKey, source: 'pointer' | 'keyboard' = 'keyboard'): void => {
    if (!this.reorderEnabled() || this.saving || this.loading || this.moreInFlight) return
    const from = this.currentRows().findIndex((row) => this.getRowKey(row) === key)
    if (from === -1) return
    this.move = { key, from, to: from, source }
    this.reorderEvent = null
    this.failed = false
    this.invalidate(true)
  }

  moveTo = (index: number): void => {
    const move = this.move
    if (!move) return
    const to = Math.max(0, Math.min(this.currentRows().length - 1, index))
    if (to === move.to) return
    this.move = { ...move, to }
    this.invalidate(true)
  }

  moveBy = (delta: number): void => {
    if (this.move) this.moveTo(this.move.to + delta)
  }

  cancelMove = (): void => {
    const move = this.move
    if (!move) return
    this.move = null
    this.reorderEvent = { type: 'cancelled', position: move.from + 1, total: this.currentRows().length }
    this.invalidate(true)
  }

  /** Drop the picked-up row at the chosen slot and save it. */
  commitMove = (): void => {
    const move = this.move
    if (!move) return
    if (move.to === move.from) {
      this.cancelMove()
      return
    }

    const rows = this.currentRows()
    const target = rows[move.to] === undefined ? undefined : this.getRowKey(rows[move.to] as Row)
    this.move = null
    if (target === undefined) {
      this.invalidate(true)
      return
    }

    void this.performMove(move.key, target, move.to > move.from ? 'after' : 'before', move.to + 1)
  }

  private applyOrder(rows: Row[]): void {
    if (this.options.infinite) this.loaded = rows
    else this.optimistic = rows
  }

  /** Show the new order at once, save it, and restore the old order if saving fails. */
  private async performMove(
    key: RowKey,
    target: RowKey,
    position: MovePosition,
    newPosition: number,
  ): Promise<void> {
    const reorder = this.table.reorder
    if (!reorder) return

    const startedWith = this.table
    const before = this.currentRows()
    this.applyOrder(moveRelative(before, (row) => this.getRowKey(row), key, target, position))
    this.saving = true
    this.failed = false
    this.reorderEvent = { type: 'dropped', position: newPosition, total: before.length }
    this.invalidate(true)

    try {
      await (this.options.sendReorder ?? defaultReorderSender)(reorder.url, {
        id: String(key),
        target: String(target),
        position,
      })
      this.options.onReordered?.(this.rowKeysOf(this.currentRows()))
    } catch {
      // Only undo if the server has not replaced the rows in the meantime.
      if (this.table === startedWith) this.applyOrder(before)
      this.failed = true
      this.reorderEvent = null
    } finally {
      this.saving = false
      this.invalidate(true)
    }
  }

  // --- cell editing -------------------------------------------------------------

  /** Dismiss a cell's error message. */
  clearEditError = (key: RowKey, column: string): void => {
    if (this.editErrors.delete(cellId(key, column))) this.invalidate(true)
  }

  /**
   * Save one cell. The new value shows at once; if the server refuses, the old value comes back and the
   * cell gets an error message. Resolves true when saved. Locked, unknown and already-saving cells are ignored.
   */
  editCell = async (key: RowKey, columnKey: string, raw: unknown): Promise<boolean> => {
    const edit = this.table.edit
    const column = this.table.columns.find((candidate) => candidate.key === columnKey)
    const row = this.currentRows().find((candidate) => this.getRowKey(candidate) === key)
    const id = cellId(key, columnKey)
    if (!edit || !column?.edit || !row || !isCellEditable(row, column) || this.editPending.has(id))
      return false

    const value = coerceEditValue(column.edit.type, raw)
    const startedWith = this.table
    const previous = this.overrides.get(key)
    this.overrides.set(key, { ...previous, [columnKey]: value })
    this.editPending.add(id)
    this.editErrors.delete(id)
    this.invalidate(true)

    try {
      const response = await (this.options.sendEdit ?? defaultEditSender)(edit.url, {
        id: String(key),
        column: columnKey,
        value,
      })
      const saved = response?.row
      if (this.table === startedWith)
        this.overrides.set(
          key,
          saved ? { ...saved } : { ...this.overrides.get(key), [columnKey]: response?.value ?? value },
        )
      this.markSaved(id)
      this.options.onEdited?.({ key, column: columnKey, value: response?.value ?? value, row: saved })
      return true
    } catch (error) {
      if (this.table === startedWith) {
        if (previous) this.overrides.set(key, previous)
        else this.overrides.delete(key)
      }
      this.editErrors.set(id, error instanceof EditError && error.message !== '' ? error.message : '')
      return false
    } finally {
      this.editPending.delete(id)
      this.invalidate(true)
    }
  }

  private markSaved(id: string): void {
    this.editSaved.add(id)
    const timer = setTimeout(() => {
      this.editSaved.delete(id)
      this.timers.delete(`saved:${id}`)
      this.invalidate(true)
    }, 1800)
    this.timers.set(`saved:${id}`, timer)
  }

  // --- internals ---------------------------------------------------------------

  private visit(patch: Patch, more = false): void {
    // Anything typed so far is part of the visit; pending debounced navigations are superseded.
    // A load-more request leaves them alone: it carries the server's state, not the typed text.
    if (!more) {
      this.timers.forEach((timer) => clearTimeout(timer))
      this.timers.clear()
    }

    const url = buildVisitUrl(
      this.table,
      {
        search: patch.search ?? this.search,
        sorts: patch.sorts ?? currentSorts(this.table.state),
        perPage: patch.perPage ?? this.table.state.per_page,
        page: patch.page ?? 1,
        filters: patch.filters ?? this.filters,
        columnSearch: patch.columnSearch ?? this.columnSearch,
        cursor: patch.cursor ?? '',
      },
      (this.options.getLocationSearch ?? defaultLocationSearch)(),
    )

    this.options.navigate(url, {
      preserveState: this.options.preserveState ?? true,
      preserveScroll: this.options.preserveScroll ?? true,
      replace: this.options.replace ?? true,
      ...(this.options.only ? { only: this.options.only } : {}),
      ...(more ? { preserveUrl: true } : {}),
      onStart: () => this.setLoading(true),
      onFinish: () => {
        if (this.moreInFlight) {
          this.moreInFlight = false
          this.invalidate(true)
        }
        this.setLoading(false)
      },
    })
  }

  private schedule(key: string, run: () => void): void {
    const existing = this.timers.get(key)
    if (existing !== undefined) clearTimeout(existing)

    this.timers.set(
      key,
      setTimeout(() => {
        this.timers.delete(key)
        run()
      }, this.options.debounce ?? 300),
    )
  }

  private setLoading(loading: boolean): void {
    if (this.loading === loading) return
    this.loading = loading
    if (loading) this.hasNavigated = true
    this.invalidate(true)
  }

  private invalidate(notify: boolean): void {
    this.cached = null
    if (notify) this.listeners.forEach((listener) => listener())
  }

  private selectedKeys(): readonly RowKey[] {
    return this.options.selected ?? this.internalSelection
  }

  /** What a page of rows was fetched for: everything except which page it is. */
  private queryOf(table: DataTablePayload<Row>): Record<string, unknown> {
    const state = table.state
    return {
      search: state.search,
      sorts: currentSorts(state),
      filters: state.filters,
      column_search: state.column_search ?? {},
      per_page: state.per_page,
    }
  }

  private resetAccumulation(table: DataTablePayload<Row>): void {
    this.loaded = [...table.data]
    this.lastPage = table.meta.current_page
    this.nextCursor = table.meta.next_cursor ?? null
    this.accumulatedFor = this.queryOf(table)
  }

  /**
   * Append the payload's rows when it is the next page of the same query; otherwise start over from it.
   * Decided from the data alone (not from "I asked for more"), because the framework may deliver new
   * props after the visit has finished.
   */
  private absorb(table: DataTablePayload<Row>): void {
    const meta = table.meta
    const sameQuery = deepEqual(this.queryOf(table), this.accumulatedFor)
    const isNext =
      meta.mode === 'cursor'
        ? table.state.cursor !== '' && table.state.cursor === this.nextCursor
        : meta.current_page !== null && this.lastPage !== null && meta.current_page === this.lastPage + 1

    if (!(this.options.infinite && sameQuery && isNext)) {
      this.resetAccumulation(table)
      return
    }

    const seen = new Set(this.rowKeysOf(this.loaded))
    const fresh = table.data.filter((row) => {
      const key = this.getRowKey(row)
      return key === undefined || !seen.has(key)
    })

    this.loaded = [...this.loaded, ...fresh]
    this.lastPage = meta.current_page
    this.nextCursor = meta.next_cursor ?? null
  }

  /** The rows to show: every loaded page in infinite mode, otherwise the current page. */
  private currentRows(): Row[] {
    const rows = this.optimistic ?? (this.options.infinite ? this.loaded : this.table.data)
    if (this.overrides.size === 0) return rows
    return rows.map((row) => {
      const key = this.getRowKey(row)
      const override = key === undefined ? undefined : this.overrides.get(key)
      return override ? ({ ...row, ...override } as Row) : row
    })
  }

  private rowKeysOf(rows: Row[]): RowKey[] {
    const keys: RowKey[] = []
    for (const row of rows) {
      const key = this.getRowKey(row)
      if (key !== undefined) keys.push(key)
    }
    return keys
  }

  private storageKey(): string {
    return this.options.storageKey ?? `inertia-datatable:${this.table.name ?? 'default'}:columns`
  }

  /** Read saved visibility once per storage key; only known columns and boolean values are accepted. */
  private loadVisibility(): void {
    const storage = this.options.storage
    if (!storage) return

    const key = this.storageKey()
    if (this.loadedStorageKey === key) return
    this.loadedStorageKey = key

    try {
      const parsed: unknown = JSON.parse(storage.getItem(key) ?? 'null')
      if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) return

      // Current format `{ v: 2, visibility, order }`; the first release saved the visibility map alone.
      const record = parsed as Record<string, unknown>
      const current = record.v === 2
      const visibility = current ? record.visibility : parsed
      const order = current ? record.order : []

      const known = new Set(this.table.columns.map((column) => column.key))
      const loaded: Record<string, boolean> = {}
      if (visibility !== null && typeof visibility === 'object' && !Array.isArray(visibility)) {
        for (const [column, visible] of Object.entries(visibility)) {
          if (known.has(column) && typeof visible === 'boolean') loaded[column] = visible
        }
      }
      this.visibility = loaded
      this.order = Array.isArray(order)
        ? [...new Set(order.filter((item): item is string => typeof item === 'string' && known.has(item)))]
        : []
    } catch {
      /* corrupt preference: ignore and use the server defaults */
    }
  }

  private saveVisibility(): void {
    const storage = this.options.storage
    if (!storage) return

    if (Object.keys(this.visibility).length === 0 && this.order.length === 0)
      storage.removeItem(this.storageKey())
    else
      storage.setItem(
        this.storageKey(),
        JSON.stringify({ v: 2, visibility: this.visibility, order: this.order }),
      )
  }

  private buildSnapshot(): DataTableSnapshot<Row> {
    const table = this.table
    const rows = this.currentRows()
    const rowKeys = this.rowKeysOf(rows)
    const selected = [...this.selectedKeys()]
    const state = table.state
    const defaults = table.defaults

    const ordered = this.orderedColumns()
    const columnVisibility: Record<string, boolean> = {}
    for (const column of table.columns)
      columnVisibility[column.key] = this.visibility[column.key] ?? !column.hidden

    return {
      table,
      rows,
      columns: ordered,
      visibleColumns: ordered.filter((column) => columnVisibility[column.key]),
      columnVisibility,
      columnOrder: this.order,
      columnsCustomized: Object.keys(this.visibility).length > 0 || this.order.length > 0,
      columnMove: this.columnMove,
      reorder: {
        available: table.reorder != null,
        enabled: this.reorderEnabled(),
        column: table.reorder?.column ?? null,
        move: this.move,
        saving: this.saving,
        failed: this.failed,
        event: this.reorderEvent,
      },
      edit: {
        available: table.edit != null,
        pending: [...this.editPending],
        errors: Object.fromEntries(this.editErrors),
        saved: [...this.editSaved],
      },
      search: this.search,
      filters: this.filters,
      columnSearch: this.columnSearch,
      sorts: currentSorts(state),
      loading: this.loading,
      hasNavigated: this.hasNavigated,
      infinite: this.options.infinite === true,
      loadingMore: this.moreInFlight,
      activeFilters: Object.keys(this.filters).length,
      selected,
      rowKeys,
      pageSelection: pageSelection(selected, rowKeys),
      pages: pageControls(table.meta),
      isDefault:
        state.search === '' &&
        Object.keys(state.column_search ?? {}).length === 0 &&
        deepEqual(state.filters, defaults?.filters ?? {}) &&
        deepEqual(currentSorts(state), defaults?.sorts ?? []) &&
        state.per_page === (defaults?.per_page ?? state.per_page),
    }
  }
}
