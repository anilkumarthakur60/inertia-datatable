/** @jsxImportSource react */
import { useEffect, useId, useRef, useState, type ReactNode, type RefObject } from 'react'
import {
  buildExportUrl,
  columnStyle,
  beginPointerDrag,
  describeCell,
  describeReorder,
  handleMoveKey,
  indexAtPoint,
  isRtl,
  describeSummary,
  focusableIn,
  getCellValue,
  icons,
  listOf,
  rangeOf,
  toggleMultiValue,
  trapTab,
  updateRangeBound,
  type ClassResolver,
  type DataTableColumn,
  type RowKey,
  type RowMenuItem,
  cellId,
  isCellEditable,
  type DataTableController,
  type DataTableSnapshot,
  type IconName,
  type Translator,
} from '../core/index.js'

export type PartContext<Row extends object = Record<string, unknown>> = {
  state: DataTableSnapshot<Row>
  actions: DataTableController<Row>
  t: Translator
  cx: ClassResolver
  locale?: string
}

type Part<Row extends object> = { ui: PartContext<Row> }

export function Icon({ name, className }: { name: IconName; className?: string }) {
  return (
    <svg
      className={className ?? 'idt__icon'}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {icons[name].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  )
}

export function SearchBox<Row extends object>({ ui, placeholder }: Part<Row> & { placeholder?: string }) {
  const { state, actions, t, cx } = ui
  return (
    <label className={cx('search')}>
      <span className={cx('srOnly')}>{t('search')}</span>
      <Icon name="search" className={cx('icon')} />
      <input
        type="search"
        value={state.search}
        placeholder={placeholder ?? t('searchPlaceholder')}
        onChange={(event) => actions.setSearch(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') actions.flushSearch()
        }}
      />
    </label>
  )
}

function Field<Row extends object>({
  ui,
  label,
  children,
  group,
}: {
  ui: PartContext<Row>
  label: string
  children: ReactNode
  group?: boolean
}) {
  const { cx } = ui
  if (group) {
    return (
      <fieldset className={cx('field')}>
        <legend className={cx('fieldLabel')}>{label}</legend>
        {children}
      </fieldset>
    )
  }
  return (
    <label className={cx('field')}>
      <span className={cx('fieldLabel')}>{label}</span>
      {children}
    </label>
  )
}

function FilterControl<Row extends object>({ ui, column }: Part<Row> & { column: DataTableColumn }) {
  const { state, actions, t, cx } = ui
  const filter = column.filter
  if (!filter) return null
  const value = state.filters[column.key]
  const label = column.label

  switch (filter.type) {
    case 'select':
    case 'boolean':
      return (
        <Field ui={ui} label={label}>
          <select
            className={cx('input')}
            value={typeof value === 'string' ? value : ''}
            onChange={(event) => actions.setFilter(column.key, event.target.value)}
          >
            <option value="">{t('filterAll', { column: label })}</option>
            {column.options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </Field>
      )
    case 'multi_select':
      return (
        <Field ui={ui} label={label} group>
          <div className="idt__options">
            {column.options.map((option) => (
              <label key={option.value} className="idt__option">
                <input
                  type="checkbox"
                  className={cx('checkbox')}
                  checked={listOf(value).includes(option.value)}
                  onChange={() => actions.setFilter(column.key, toggleMultiValue(value, option.value))}
                />
                <span>{option.label}</span>
              </label>
            ))}
          </div>
        </Field>
      )
    case 'text':
      return (
        <Field ui={ui} label={label}>
          <input
            type="search"
            className={cx('input')}
            value={typeof value === 'string' ? value : ''}
            placeholder={label}
            maxLength={typeof filter.max_length === 'number' ? filter.max_length : undefined}
            onChange={(event) => actions.setFilter(column.key, event.target.value)}
          />
        </Field>
      )
    case 'date_range': {
      const range = rangeOf(value)
      return (
        <Field ui={ui} label={label} group>
          <div className="idt__range">
            <label>
              <span className={cx('srOnly')}>{t('dateFrom', { column: label })}</span>
              <input
                type="date"
                className={cx('input')}
                value={range.from}
                onChange={(event) =>
                  actions.setFilter(column.key, updateRangeBound(value, 'from', event.target.value))
                }
              />
            </label>
            <label>
              <span className={cx('srOnly')}>{t('dateTo', { column: label })}</span>
              <input
                type="date"
                className={cx('input')}
                value={range.to}
                onChange={(event) =>
                  actions.setFilter(column.key, updateRangeBound(value, 'to', event.target.value))
                }
              />
            </label>
          </div>
        </Field>
      )
    }
    default:
      return null // custom filter types are rendered by the consumer
  }
}

/** True when a column's filter or column search currently has a value. */
function columnFilterActive<Row extends object>(
  state: DataTableSnapshot<Row>,
  column: DataTableColumn,
): boolean {
  return column.key in state.filters || (state.columnSearch[column.key] ?? '') !== ''
}

/** The chevron button that opens and closes a row's detail panel. */
export function ExpandToggle<Row extends object>({
  ui,
  open,
  onToggle,
}: Part<Row> & { open: boolean; onToggle: () => void }) {
  const { t, cx } = ui
  return (
    <button
      type="button"
      className={cx('expandButton')}
      aria-expanded={open}
      aria-label={open ? t('collapseRow') : t('expandRow')}
      onClick={onToggle}
    >
      <Icon name="chevronRight" className={cx('icon')} />
    </button>
  )
}

/**
 * A three-dot menu for one row. Items run `onSelect` or follow `href`; `confirm` asks first. Arrow keys move,
 * Escape closes and returns focus to the button.
 */
export function RowMenu<Row extends object>({ ui, items }: Part<Row> & { items: RowMenuItem[] }) {
  const { t, cx } = ui
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null)
  const [confirming, setConfirming] = useState<RowMenuItem | null>(null)
  const root = useRef<HTMLSpanElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const open = pos !== null

  const close = (restoreFocus = false) => {
    setPos(null)
    setConfirming(null)
    if (restoreFocus) button.current?.focus()
  }

  useEffect(() => {
    if (!open) return
    panel.current
      ?.querySelector<HTMLElement>('[role="menuitem"]:not(:disabled), button:not(:disabled)')
      ?.focus()
    const onPointer = (event: MouseEvent) => {
      if (!root.current?.contains(event.target as Node)) close()
    }
    const onMove = () => close()
    document.addEventListener('mousedown', onPointer)
    window.addEventListener('resize', onMove)
    window.addEventListener('scroll', onMove, true)
    return () => {
      document.removeEventListener('mousedown', onPointer)
      window.removeEventListener('resize', onMove)
      window.removeEventListener('scroll', onMove, true)
    }
  }, [open, confirming])

  const toggle = () => {
    if (open) return close()
    const rect = button.current?.getBoundingClientRect()
    if (rect)
      setPos({ top: rect.bottom + 4, left: Math.max(8, Math.min(rect.right - 192, window.innerWidth - 200)) })
  }

  const run = (item: RowMenuItem) => {
    close()
    void item.onSelect?.()
  }

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.stopPropagation()
      close(true)
      return
    }
    if (event.key === 'Tab') {
      close()
      return
    }
    const focusable = Array.from(
      panel.current?.querySelectorAll<HTMLElement>(
        '[role="menuitem"]:not(:disabled), button:not(:disabled)',
      ) ?? [],
    )
    const at = focusable.indexOf(document.activeElement as HTMLElement)
    const move = (index: number) => {
      event.preventDefault()
      focusable[(index + focusable.length) % focusable.length]?.focus()
    }
    if (event.key === 'ArrowDown') move(at + 1)
    else if (event.key === 'ArrowUp') move(at - 1)
    else if (event.key === 'Home') move(0)
    else if (event.key === 'End') move(focusable.length - 1)
  }

  const label = t('rowMenu')
  return (
    <span className={cx('rowMenu')} ref={root}>
      <button
        type="button"
        ref={button}
        className={cx('rowMenuButton')}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={toggle}
      >
        <Icon name="more" className={cx('icon')} />
      </button>
      {pos && (
        <div
          ref={panel}
          className={cx('rowMenuPanel')}
          role="menu"
          aria-label={label}
          style={{ top: pos.top, left: pos.left }}
          onKeyDown={onKeyDown}
        >
          {confirming ? (
            <div className={cx('menuConfirm')} role="alertdialog" aria-label={t('confirmTitle')}>
              <span>{typeof confirming.confirm === 'string' ? confirming.confirm : t('confirmTitle')}</span>
              <div>
                <button type="button" className={cx('buttonGhost')} onClick={() => setConfirming(null)}>
                  {t('cancel')}
                </button>
                <button
                  type="button"
                  className={cx(confirming.destructive ? 'buttonDanger' : 'buttonPrimary')}
                  onClick={() => run(confirming)}
                >
                  {t('confirm')}
                </button>
              </div>
            </div>
          ) : (
            items.map((item, index) => {
              if (item.separator) return <hr key={`sep-${index}`} />
              const className = cx(item.destructive ? 'menuItemDanger' : 'menuItem')
              return item.href && !item.disabled ? (
                <a
                  key={item.label}
                  role="menuitem"
                  className={className}
                  href={item.href}
                  onClick={() => close()}
                >
                  {item.label}
                </a>
              ) : (
                <button
                  key={item.label}
                  type="button"
                  role="menuitem"
                  className={className}
                  disabled={item.disabled}
                  onClick={() => (item.confirm ? setConfirming(item) : run(item))}
                >
                  {item.label}
                </button>
              )
            })
          )}
        </div>
      )}
    </span>
  )
}

/** Date inputs want `YYYY-MM-DD`; the server may send a full timestamp. */
function editDraft(type: string, value: unknown): string {
  const text = value === null || value === undefined ? '' : String(value)
  return type === 'date' ? text.slice(0, 10) : text
}

/**
 * An editable cell: a switch for toggles, otherwise the formatted value that turns into an input (or a
 * select) on click or Enter. Enter or leaving the field saves, Escape cancels. The value shows at once and
 * snaps back with a message if the server refuses. Locked cells render read-only.
 */
export function EditableCell<Row extends object>({
  ui,
  row,
  column,
  rowKey,
  children,
}: Part<Row> & { row: Row; column: DataTableColumn; rowKey: RowKey; children: ReactNode }) {
  const { state, actions, t, cx } = ui
  const type = column.edit?.type ?? 'text'
  const id = cellId(rowKey, column.key)
  const pending = state.edit.pending.includes(id)
  const error = state.edit.errors[id]
  const saved = state.edit.saved.includes(id)
  const editable = isCellEditable(row, column)
  const value = getCellValue(row, column.key)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const cancelled = useRef(false)
  const label = t('editCell', { column: column.label })

  const status = (
    <>
      {error !== undefined && (
        <span role="alert" className={cx('editError')}>
          {error === '' ? t('editFailedGeneric') : t('editFailed', { message: error })}
        </span>
      )}
      {saved && (
        <>
          <span className={cx('editSaved')} aria-hidden="true">
            <Icon name="check" className={cx('icon')} />
          </span>
          <span className={cx('srOnly')} role="status">
            {t('saved')}
          </span>
        </>
      )}
    </>
  )

  if (type === 'toggle') {
    const checked = value === true || value === 1 || value === '1' || value === 'true'
    return (
      <>
        <button
          type="button"
          role="switch"
          className={cx('switch')}
          aria-checked={checked}
          aria-label={label}
          aria-busy={pending}
          title={editable ? undefined : t('editLocked')}
          disabled={!editable || pending}
          onClick={() => void actions.editCell(rowKey, column.key, !checked)}
        >
          <span className={cx('switchThumb')} />
        </button>
        {status}
      </>
    )
  }

  if (!editable) return <>{children}</>

  const start = () => {
    actions.clearEditError(rowKey, column.key)
    cancelled.current = false
    setDraft(editDraft(type, value))
    setEditing(true)
  }

  const finish = (next: string) => {
    setEditing(false)
    if (next !== editDraft(type, value)) void actions.editCell(rowKey, column.key, next)
  }

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape') {
      cancelled.current = true
      setEditing(false)
    } else if (event.key === 'Enter' && type !== 'select') {
      event.preventDefault()
      cancelled.current = true
      finish(draft)
    }
  }

  if (editing) {
    return type === 'select' ? (
      <select
        autoFocus
        className={cx('input', cx('editInput'))}
        aria-label={label}
        value={draft}
        onChange={(event) => {
          cancelled.current = true
          finish(event.target.value)
        }}
        onKeyDown={onKeyDown}
        onBlur={() => setEditing(false)}
      >
        {column.edit?.options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    ) : (
      <input
        autoFocus
        type={type === 'number' ? 'number' : type === 'date' ? 'date' : 'text'}
        className={cx('input', cx('editInput'))}
        aria-label={label}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={onKeyDown}
        onBlur={() => {
          if (!cancelled.current) finish(draft)
        }}
      />
    )
  }

  return (
    <>
      <button
        type="button"
        className={cx('editButton')}
        aria-label={label}
        aria-busy={pending}
        disabled={pending}
        onClick={start}
      >
        {children}
        <Icon name="pencil" className={cx('icon')} />
      </button>
      {status}
    </>
  )
}

/** Header funnel button that opens a popover with this column's own filter (or its column search). */
export function ColumnFilter<Row extends object>({ ui, column }: Part<Row> & { column: DataTableColumn }) {
  const { state, actions, t, cx } = ui
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null)
  const root = useRef<HTMLSpanElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const open = pos !== null

  const close = (restoreFocus = false) => {
    setPos(null)
    if (restoreFocus) button.current?.focus()
  }

  useEffect(() => {
    if (!open) return
    const onPointer = (event: MouseEvent) => {
      if (!root.current?.contains(event.target as Node)) setPos(null)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setPos(null)
        button.current?.focus()
      }
    }
    const onMove = () => setPos(null)
    document.addEventListener('mousedown', onPointer)
    document.addEventListener('keydown', onKey)
    window.addEventListener('resize', onMove)
    window.addEventListener('scroll', onMove, true)
    return () => {
      document.removeEventListener('mousedown', onPointer)
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('resize', onMove)
      window.removeEventListener('scroll', onMove, true)
    }
  }, [open])

  const toggle = () => {
    if (open) return close()
    const rect = button.current?.getBoundingClientRect()
    if (rect)
      setPos({ top: rect.bottom + 4, left: Math.max(8, Math.min(rect.left, window.innerWidth - 248)) })
  }

  const label = t('columnFilter', { column: column.label })
  return (
    <span className={cx('columnFilter')} ref={root}>
      <button
        type="button"
        ref={button}
        className={cx('columnFilterButton')}
        aria-label={label}
        aria-haspopup="true"
        aria-expanded={open}
        data-active={columnFilterActive(state, column)}
        onClick={toggle}
      >
        <Icon name="funnel" className={cx('icon')} />
      </button>
      {pos && (
        <div
          className={cx('columnFilterMenu')}
          role="group"
          aria-label={label}
          style={{ top: pos.top, left: pos.left }}
        >
          {column.filter ? (
            <FilterControl ui={ui} column={column} />
          ) : (
            <Field ui={ui} label={column.label}>
              <input
                type="search"
                className={cx('input')}
                autoFocus
                placeholder={t('columnSearch', { column: column.label })}
                value={state.columnSearch[column.key] ?? ''}
                onChange={(event) => actions.setColumnSearch(column.key, event.target.value)}
              />
            </Field>
          )}
        </div>
      )}
    </span>
  )
}

/** The filter fields, stacked. Rendered inside the sheet by `FiltersSheet`, or use it anywhere. */
export function Filters<Row extends object>({ ui }: Part<Row>) {
  const { state, cx } = ui
  const filterable = state.columns.filter((column) => column.filter)
  if (filterable.length === 0) return null
  return (
    <div className={cx('filters')}>
      {filterable.map((column) => (
        <FilterControl key={column.key} ui={ui} column={column} />
      ))}
    </div>
  )
}

/** A modal side panel: focus moves in, Tab is trapped, Escape and the overlay close it, focus returns on close. */
export function Sheet<Row extends object>({
  ui,
  open,
  onClose,
  title,
  description,
  footer,
  children,
}: Part<Row> & {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  footer?: ReactNode
  children: ReactNode
}) {
  const { cx, t } = ui
  const panel = useRef<HTMLDivElement>(null)
  const titleId = useId()
  const descriptionId = useId()

  useEffect(() => {
    if (!open || !panel.current) return
    const previous = document.activeElement as HTMLElement | null
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    ;(focusableIn(panel.current)[0] ?? panel.current).focus()

    return () => {
      document.body.style.overflow = overflow
      previous?.focus?.()
    }
  }, [open])

  if (!open) return null

  return (
    <div className="idt__sheet-root">
      <div className={cx('sheetOverlay')} onClick={onClose} aria-hidden="true" />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        tabIndex={-1}
        className={cx('sheet')}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.stopPropagation()
            onClose()
            return
          }
          if (panel.current) trapTab(event.nativeEvent, panel.current)
        }}
      >
        <div className={cx('sheetHeader')}>
          <div>
            <h2 id={titleId} className={cx('sheetTitle')}>
              {title}
            </h2>
            {description && (
              <p id={descriptionId} className={cx('sheetDescription')}>
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            className={cx('buttonGhost', 'idt__icon-button')}
            onClick={onClose}
            aria-label={t('close')}
          >
            <Icon name="x" className={cx('icon')} />
          </button>
        </div>
        <div className={cx('sheetBody')}>{children}</div>
        {footer && <div className={cx('sheetFooter')}>{footer}</div>}
      </div>
    </div>
  )
}

/** The "Filters" button (with an active-count badge) and the sheet it opens. Renders nothing without filters. */
export function FiltersSheet<Row extends object>({ ui }: Part<Row>) {
  const { state, t, cx } = ui
  const [open, setOpen] = useState(false)
  if (!state.columns.some((column) => column.filter)) return null

  return (
    <>
      <button
        type="button"
        className={cx('filterButton')}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <Icon name="filter" className={cx('icon')} />
        {t('filters')}
        {state.activeFilters > 0 && <span className={cx('filterBadge')}>{state.activeFilters}</span>}
      </button>
      <Sheet
        ui={ui}
        open={open}
        onClose={() => setOpen(false)}
        title={t('filtersTitle')}
        description={t('filtersDescription')}
        footer={
          <>
            <button type="button" className={cx('buttonPrimary')} onClick={() => setOpen(false)}>
              {t('showResults')}
            </button>
          </>
        }
      >
        <Filters ui={ui} />
      </Sheet>
    </>
  )
}

export function PageSize<Row extends object>({ ui }: Part<Row>) {
  const { state, actions, t, cx } = ui
  return (
    <label className={cx('pageSize')}>
      <span>{t('perPage')}</span>
      <select
        className={cx('input')}
        value={state.table.state.per_page}
        onChange={(event) => actions.setPerPage(Number(event.target.value))}
      >
        {state.table.per_page_options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </label>
  )
}

export function ClearButton<Row extends object>({ ui }: Part<Row>) {
  const { state, actions, t, cx } = ui
  if (
    state.isDefault &&
    state.search === '' &&
    Object.keys(state.filters).length === 0 &&
    Object.keys(state.columnSearch).length === 0
  )
    return null
  return (
    <button type="button" className={cx('buttonGhost', cx('clear'))} onClick={actions.reset}>
      <Icon name="x" className={cx('icon')} />
      {t('reset')}
    </button>
  )
}

export function ColumnPicker<Row extends object>({ ui }: Part<Row>) {
  const { state, actions, t, cx } = ui
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onPointer = (event: MouseEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div className={cx('columnPicker')} ref={root}>
      <button
        type="button"
        className={cx('button')}
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => setOpen(!open)}
      >
        <Icon name="sliders" className={cx('icon')} />
        {t('columns')}
      </button>
      {open && (
        <div className={cx('columnPickerMenu')} role="group" aria-label={t('columnsLabel')}>
          {state.columns.map((column, index) => (
            <div key={column.key} className={cx('pickerRow')}>
              <label className="idt__option">
                <input
                  type="checkbox"
                  className={cx('checkbox')}
                  checked={state.columnVisibility[column.key]}
                  onChange={() => actions.toggleColumn(column.key)}
                />
                <span>{column.label}</span>
              </label>
              <button
                type="button"
                className={cx('pickerMove')}
                disabled={index === 0}
                aria-label={t('moveColumnEarlier', { column: column.label })}
                onClick={() => actions.moveColumn(column.key, -1)}
              >
                <Icon name="arrowUp" className={cx('icon')} />
              </button>
              <button
                type="button"
                className={cx('pickerMove')}
                disabled={index === state.columns.length - 1}
                aria-label={t('moveColumnLater', { column: column.label })}
                onClick={() => actions.moveColumn(column.key, 1)}
              >
                <Icon name="arrowDown" className={cx('icon')} />
              </button>
            </div>
          ))}
          {state.columnsCustomized && (
            <button type="button" className={cx('buttonGhost')} onClick={actions.resetColumns}>
              <Icon name="rotateCcw" className={cx('icon')} />
              {t('resetColumns')}
            </button>
          )}
        </div>
      )}
    </div>
  )
}

export function BulkBar<Row extends object>({ ui, children }: Part<Row> & { children?: ReactNode }) {
  const { state, actions, t, cx } = ui
  if (state.selected.length === 0) return null
  return (
    <div
      className={cx('bulkBar')}
      role="region"
      aria-label={t('selectedCount', { count: state.selected.length })}
    >
      <span>{t('selectedCount', { count: state.selected.length })}</span>
      {children}
      <button type="button" className={cx('buttonGhost')} onClick={actions.clearSelection}>
        {t('clearSelection')}
      </button>
    </div>
  )
}

/** Left side of the footer: the selection count when rows are selected, otherwise the result range. */
export function Summary<Row extends object>({ ui, selectable }: Part<Row> & { selectable?: boolean }) {
  const { state, t, cx } = ui
  return <span className={cx('summary')}>{describeSummary(state, t, selectable === true)}</span>
}

/**
 * Infinite mode: asks for the next page as this marker nears the viewport, or the bounded scroll area given
 * as `scrollRef`. Render it INSIDE that scroll area, after the table: an observer only sees descendants of
 * its root, and a marker outside a clipping container is always "visible".
 */
export function InfiniteSentinel<Row extends object>({
  ui,
  scrollRef,
}: Part<Row> & { scrollRef?: RefObject<HTMLElement | null> }) {
  const { state, actions, cx } = ui
  const sentinel = useRef<HTMLDivElement>(null)
  const canNext = state.pages.canNext
  const count = state.rows.length

  // Re-observe whenever the rows change so a marker that is still visible asks again; deliberately not
  // keyed on `loading`, so a failed request does not retry in a tight loop.
  useEffect(() => {
    const target = sentinel.current
    if (!target || !canNext || typeof IntersectionObserver === 'undefined') return undefined
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) actions.loadMore()
      },
      { root: scrollRef?.current ?? null, rootMargin: '200px' },
    )
    observer.observe(target)
    return () => observer.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canNext, count])

  return <div ref={sentinel} className={cx('sentinel')} aria-hidden="true" />
}

/** Infinite mode: the "Load more" button (keyboard users, no IntersectionObserver) and the end-of-list note. */
export function LoadMore<Row extends object>({ ui }: Part<Row>) {
  const { state, actions, t, cx } = ui
  return (
    <div className={cx('more')}>
      {state.pages.canNext ? (
        <button
          type="button"
          className={cx('button')}
          disabled={state.loadingMore}
          onClick={() => actions.loadMore()}
        >
          {state.loadingMore ? t('loadingMore') : t('loadMore')}
        </button>
      ) : (
        state.rows.length > 0 && <span className={cx('summary')}>{t('endOfResults')}</span>
      )}
    </div>
  )
}

export function Pagination<Row extends object>({ ui }: Part<Row>) {
  const { state, actions, t, cx } = ui
  const { pages } = state
  return (
    <nav className={cx('pagination')} aria-label={t('pagination')}>
      {pages.current !== null && (
        <span className={cx('pages')}>
          {pages.last !== null
            ? t('page', { current: pages.current, last: pages.last })
            : t('pageNumber', { current: pages.current })}
        </span>
      )}
      <button
        type="button"
        className={cx('button')}
        disabled={!pages.canPrevious}
        onClick={() => actions.goTo(pages.previous)}
      >
        <Icon name="chevronLeft" className={cx('icon')} />
        {t('previous')}
      </button>
      <button
        type="button"
        className={cx('button')}
        disabled={!pages.canNext}
        onClick={() => actions.goTo(pages.next)}
      >
        {t('next')}
        <Icon name="chevronRight" className={cx('icon')} />
      </button>
    </nav>
  )
}

export function ExportLink<Row extends object>({ ui, url }: Part<Row> & { url: string }) {
  const { state, t, cx } = ui
  return (
    <a className={cx('button', cx('export'))} href={buildExportUrl(state.table, url)} download>
      <Icon name="download" className={cx('icon')} />
      {t('exportCsv')}
    </a>
  )
}

/** Polite live region announcing results after a navigation; silent on the initial render. */
export function LiveStatus<Row extends object>({ ui }: Part<Row>) {
  const { state, t, cx } = ui
  const reorder = describeReorder(state, t)
  const text =
    reorder ||
    (!state.hasNavigated
      ? ''
      : state.loading
        ? t('statusLoading')
        : state.rows.length === 0
          ? t('statusEmpty')
          : t('statusResults', { count: state.table.meta.total ?? state.rows.length }))
  return (
    <div className={cx('srOnly')} role="status" aria-live="polite">
      {text}
    </div>
  )
}

/** Shown when the last row move could not be saved (the old order has been restored). */
export function ReorderNotice<Row extends object>({ ui }: Part<Row>) {
  const { state, t, cx } = ui
  if (!state.reorder.failed) return null
  return (
    <div className={cx('notice')} role="alert">
      {t('reorderFailed')}
    </div>
  )
}

/**
 * The drag handle of a row. Mouse, touch and pen: press and drag, release to drop. Keyboard: Space picks the
 * row up, arrows choose the slot, Space drops, Escape cancels. Rows are only reordered while the table is
 * sorted by the position column (ascending); otherwise the handle is disabled and says why.
 */
export function RowHandle<Row extends object>({ ui, rowKey }: Part<Row> & { rowKey: RowKey }) {
  const { state, actions, t, cx } = ui
  const { reorder } = state
  const moving = reorder.move?.key === rowKey
  const column = state.columns.find((candidate) => candidate.key === reorder.column)
  const label = t('reorderRow', { label: String(rowKey) })
  const disabled = !reorder.enabled || reorder.saving

  return (
    <button
      type="button"
      className={cx('handle')}
      aria-label={label}
      aria-pressed={moving}
      aria-disabled={disabled}
      title={reorder.enabled ? label : t('reorderHint', { column: column?.label ?? reorder.column ?? '' })}
      onPointerDown={(event) => {
        if (disabled || event.button !== 0) return
        event.preventDefault()
        event.currentTarget.focus()
        actions.startMove(rowKey, 'pointer')
        beginPointerDrag(event.currentTarget, event.nativeEvent, {
          indexAt: (x, y) => indexAtPoint(x, y, 'data-idt-row'),
          onMove: actions.moveTo,
          onEnd: (commit) => (commit ? actions.commitMove() : actions.cancelMove()),
        })
      }}
      onKeyDown={(event) => {
        if (disabled) return
        handleMoveKey(event, {
          moving,
          axis: 'y',
          rtl: false,
          start: () => actions.startMove(rowKey, 'keyboard'),
          by: actions.moveBy,
          toEdge: (end) => actions.moveTo(end ? state.rows.length - 1 : 0),
          commit: actions.commitMove,
          cancel: actions.cancelMove,
        })
      }}
      onBlur={() => {
        if (moving && reorder.move?.source === 'keyboard') actions.cancelMove()
      }}
    >
      <Icon name="grip" className={cx('icon')} />
    </button>
  )
}

/** A grip in a column header: drag it sideways to move the column, or use Space and the arrow keys. */
export function ColumnGrip<Row extends object>({ ui, column }: Part<Row> & { column: DataTableColumn }) {
  const { state, actions, t, cx } = ui
  const moving = state.columnMove?.key === column.key
  const label = t('columnGrip', { column: column.label })

  return (
    <button
      type="button"
      className={cx('columnGrip')}
      aria-label={label}
      aria-pressed={moving}
      title={label}
      onPointerDown={(event) => {
        if (event.button !== 0) return
        event.preventDefault()
        event.currentTarget.focus()
        actions.startColumnMove(column.key, 'pointer')
        beginPointerDrag(event.currentTarget, event.nativeEvent, {
          indexAt: (x, y) => indexAtPoint(x, y, 'data-idt-col'),
          onMove: actions.moveColumnTo,
          onEnd: (commit) => (commit ? actions.commitColumnMove() : actions.cancelColumnMove()),
        })
      }}
      onKeyDown={(event) => {
        handleMoveKey(event, {
          moving,
          axis: 'x',
          rtl: isRtl(event.currentTarget),
          start: () => actions.startColumnMove(column.key, 'keyboard'),
          by: actions.moveColumnBy,
          toEdge: (end) => actions.moveColumnTo(end ? state.visibleColumns.length - 1 : 0),
          commit: actions.commitColumnMove,
          cancel: actions.cancelColumnMove,
        })
      }}
      onBlur={() => {
        if (moving && state.columnMove?.source === 'keyboard') actions.cancelColumnMove()
      }}
    >
      <Icon name="grip" className={cx('icon')} />
    </button>
  )
}

export type CellContext<Row extends object> = {
  row: Row
  value: unknown
  column: DataTableColumn
  defaultContent: ReactNode
  index: number
  number: number
}

export function DefaultCell<Row extends object>({
  ui,
  row,
  column,
}: Part<Row> & { row: Row; column: DataTableColumn }) {
  const { t, cx, locale } = ui
  const cell = describeCell(getCellValue(row, column.key), column, t, locale)
  if (cell.kind === 'link')
    return (
      <a className={cx('link')} href={cell.href} rel="noopener noreferrer">
        {cell.text}
      </a>
    )
  if (cell.kind === 'badge')
    return <span className={cx('badge', `idt__badge--${cell.tone}`)}>{cell.text}</span>
  return <>{cell.text}</>
}

export { columnStyle }
