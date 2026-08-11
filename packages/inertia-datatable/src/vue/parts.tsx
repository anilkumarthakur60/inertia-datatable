import {
  defineComponent,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  watch,
  type PropType,
  type SlotsType,
  type VNode,
  type VNodeChild,
} from 'vue'
import {
  buildExportUrl,
  cellId,
  isCellEditable,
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
  type DataTableController,
  type DataTableSnapshot,
  type IconName,
  type Translator,
} from '../core/index.js'

export type PartContext = {
  state: DataTableSnapshot<object>
  actions: DataTableController<object>
  t: Translator
  cx: ClassResolver
  locale?: string
}

const ui = { type: Object as PropType<PartContext>, required: true as const }

const value = (event: Event) => (event.target as HTMLInputElement | HTMLSelectElement).value

export const Icon = defineComponent({
  name: 'DataTableIcon',
  props: {
    name: { type: String as PropType<IconName>, required: true },
    class: { type: String, default: 'idt__icon' },
  },
  setup(props) {
    return () => (
      <svg
        class={props.class}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        focusable="false"
      >
        {icons[props.name].map((d) => (
          <path key={d} d={d} />
        ))}
      </svg>
    )
  },
})

export const SearchBox = defineComponent({
  name: 'DataTableSearchBox',
  props: { ui, placeholder: { type: String, default: undefined } },
  setup(props) {
    return () => {
      const { state, actions, t, cx } = props.ui
      return (
        <label class={cx('search')}>
          <span class={cx('srOnly')}>{t('search')}</span>
          <Icon name="search" class={cx('icon')} />
          <input
            type="search"
            value={state.search}
            placeholder={props.placeholder ?? t('searchPlaceholder')}
            onInput={(event) => actions.setSearch(value(event))}
            onKeydown={(event: KeyboardEvent) => {
              if (event.key === 'Enter') actions.flushSearch()
            }}
          />
        </label>
      )
    }
  },
})

const FieldComponent = defineComponent({
  name: 'DataTableField',
  props: { ui, label: { type: String, required: true }, group: { type: Boolean, default: false } },
  slots: Object as SlotsType<{ default?: () => VNodeChild }>,
  setup(props, { slots }) {
    return () => {
      const { cx } = props.ui
      return props.group ? (
        <fieldset class={cx('field')}>
          <legend class={cx('fieldLabel')}>{props.label}</legend>
          {slots.default?.()}
        </fieldset>
      ) : (
        <label class={cx('field')}>
          <span class={cx('fieldLabel')}>{props.label}</span>
          {slots.default?.()}
        </label>
      )
    }
  },
})

// Typed so TSX accepts children; at runtime this is the component above (children become its default slot).
const Field = FieldComponent as unknown as (props: {
  ui: PartContext
  label: string
  group?: boolean
  children?: VNodeChild
}) => VNode

const FilterControl = defineComponent({
  name: 'DataTableFilterControl',
  props: { ui, column: { type: Object as PropType<DataTableColumn>, required: true } },
  setup(props) {
    return () => {
      const { state, actions, t, cx } = props.ui
      const column = props.column
      const filter = column.filter
      if (!filter) return null
      const current = state.filters[column.key]
      const label = column.label

      switch (filter.type) {
        case 'select':
        case 'boolean':
          return (
            <Field ui={props.ui} label={label}>
              <select
                class={cx('input')}
                value={typeof current === 'string' ? current : ''}
                onChange={(event) => actions.setFilter(column.key, value(event))}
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
            <Field ui={props.ui} label={label} group>
              <div class="idt__options">
                {column.options.map((option) => (
                  <label key={option.value} class="idt__option">
                    <input
                      type="checkbox"
                      class={cx('checkbox')}
                      checked={listOf(current).includes(option.value)}
                      onChange={() => actions.setFilter(column.key, toggleMultiValue(current, option.value))}
                    />
                    <span>{option.label}</span>
                  </label>
                ))}
              </div>
            </Field>
          )
        case 'text':
          return (
            <Field ui={props.ui} label={label}>
              <input
                type="search"
                class={cx('input')}
                value={typeof current === 'string' ? current : ''}
                placeholder={label}
                maxlength={typeof filter.max_length === 'number' ? filter.max_length : undefined}
                onInput={(event) => actions.setFilter(column.key, value(event))}
              />
            </Field>
          )
        case 'date_range': {
          const range = rangeOf(current)
          return (
            <Field ui={props.ui} label={label} group>
              <div class="idt__range">
                <label>
                  <span class={cx('srOnly')}>{t('dateFrom', { column: label })}</span>
                  <input
                    type="date"
                    class={cx('input')}
                    value={range.from}
                    onChange={(event) =>
                      actions.setFilter(column.key, updateRangeBound(current, 'from', value(event)))
                    }
                  />
                </label>
                <label>
                  <span class={cx('srOnly')}>{t('dateTo', { column: label })}</span>
                  <input
                    type="date"
                    class={cx('input')}
                    value={range.to}
                    onChange={(event) =>
                      actions.setFilter(column.key, updateRangeBound(current, 'to', value(event)))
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
  },
})

/** The filter fields, stacked. Rendered inside the sheet by `FiltersSheet`, or use it anywhere. */
/** The chevron button that opens and closes a row's detail panel. */
export const ExpandToggle = defineComponent({
  name: 'DataTableExpandToggle',
  props: { ui, open: { type: Boolean, default: false } },
  emits: ['toggle'],
  setup(props, { emit }) {
    return () => {
      const { t, cx } = props.ui
      return (
        <button
          type="button"
          class={cx('expandButton')}
          aria-expanded={props.open}
          aria-label={props.open ? t('collapseRow') : t('expandRow')}
          onClick={() => emit('toggle')}
        >
          <Icon name="chevronRight" class={cx('icon')} />
        </button>
      )
    }
  },
})

/**
 * A three-dot menu for one row. Items run `onSelect` or follow `href`; `confirm` asks first. Arrow keys move,
 * Escape closes and returns focus to the button.
 */
export const RowMenu = defineComponent({
  name: 'DataTableRowMenu',
  props: { ui, items: { type: Array as PropType<RowMenuItem[]>, required: true } },
  setup(props) {
    const pos = ref<{ top: number; left: number } | null>(null)
    const confirming = ref<RowMenuItem | null>(null)
    const root = ref<HTMLElement | null>(null)
    const button = ref<HTMLButtonElement | null>(null)
    const panel = ref<HTMLElement | null>(null)
    const FOCUSABLE = '[role="menuitem"]:not(:disabled), button:not(:disabled)'

    const close = (restoreFocus = false) => {
      pos.value = null
      confirming.value = null
      if (restoreFocus) button.value?.focus()
    }
    const onPointer = (event: MouseEvent) => {
      if (pos.value && !root.value?.contains(event.target as Node)) close()
    }
    const onMove = () => {
      if (pos.value) close()
    }
    onMounted(() => {
      document.addEventListener('mousedown', onPointer)
      window.addEventListener('resize', onMove)
      window.addEventListener('scroll', onMove, true)
    })
    onBeforeUnmount(() => {
      document.removeEventListener('mousedown', onPointer)
      window.removeEventListener('resize', onMove)
      window.removeEventListener('scroll', onMove, true)
    })
    const focusFirst = () => {
      void nextTick(() => panel.value?.querySelector<HTMLElement>(FOCUSABLE)?.focus())
    }
    const toggle = () => {
      if (pos.value) return close()
      const rect = button.value?.getBoundingClientRect()
      if (rect) {
        pos.value = {
          top: rect.bottom + 4,
          left: Math.max(8, Math.min(rect.right - 192, window.innerWidth - 200)),
        }
        focusFirst()
      }
    }
    const run = (item: RowMenuItem) => {
      close()
      void item.onSelect?.()
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        close(true)
        return
      }
      if (event.key === 'Tab') {
        close()
        return
      }
      const focusable = Array.from(panel.value?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])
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

    return () => {
      const { t, cx } = props.ui
      const label = t('rowMenu')
      const current = confirming.value
      return (
        <span class={cx('rowMenu')} ref={root}>
          <button
            type="button"
            ref={button}
            class={cx('rowMenuButton')}
            aria-label={label}
            aria-haspopup="menu"
            aria-expanded={pos.value !== null}
            onClick={toggle}
          >
            <Icon name="more" class={cx('icon')} />
          </button>
          {pos.value && (
            <div
              ref={panel}
              class={cx('rowMenuPanel')}
              role="menu"
              aria-label={label}
              style={{ top: `${pos.value.top}px`, left: `${pos.value.left}px` }}
              onKeydown={onKeyDown}
            >
              {current ? (
                <div class={cx('menuConfirm')} role="alertdialog" aria-label={t('confirmTitle')}>
                  <span>{typeof current.confirm === 'string' ? current.confirm : t('confirmTitle')}</span>
                  <div>
                    <button
                      type="button"
                      class={cx('buttonGhost')}
                      onClick={() => {
                        confirming.value = null
                        focusFirst()
                      }}
                    >
                      {t('cancel')}
                    </button>
                    <button
                      type="button"
                      class={cx(current.destructive ? 'buttonDanger' : 'buttonPrimary')}
                      onClick={() => run(current)}
                    >
                      {t('confirm')}
                    </button>
                  </div>
                </div>
              ) : (
                props.items.map((item, index) => {
                  if (item.separator) return <hr key={`sep-${index}`} />
                  const className = cx(item.destructive ? 'menuItemDanger' : 'menuItem')
                  return item.href && !item.disabled ? (
                    <a
                      key={item.label}
                      role="menuitem"
                      class={className}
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
                      class={className}
                      disabled={item.disabled}
                      onClick={() => {
                        if (item.confirm) {
                          confirming.value = item
                          focusFirst()
                        } else run(item)
                      }}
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
  },
})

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
export const EditableCell = defineComponent({
  name: 'DataTableEditableCell',
  props: {
    ui,
    row: { type: Object as PropType<object>, required: true },
    column: { type: Object as PropType<DataTableColumn>, required: true },
    rowKey: { type: [String, Number] as PropType<RowKey>, required: true },
  },
  slots: Object as SlotsType<{ default?: () => VNodeChild }>,
  setup(props, { slots }) {
    const editing = ref(false)
    const draft = ref('')
    let cancelled = false

    return () => {
      const { state, actions, t, cx } = props.ui
      const column = props.column
      const type = column.edit?.type ?? 'text'
      const id = cellId(props.rowKey, column.key)
      const pending = state.edit.pending.includes(id)
      const error = state.edit.errors[id]
      const saved = state.edit.saved.includes(id)
      const editable = isCellEditable(props.row, column)
      const value = getCellValue(props.row, column.key)
      const label = t('editCell', { column: column.label })

      const status = (
        <>
          {error !== undefined && (
            <span role="alert" class={cx('editError')}>
              {error === '' ? t('editFailedGeneric') : t('editFailed', { message: error })}
            </span>
          )}
          {saved && (
            <>
              <span class={cx('editSaved')} aria-hidden="true">
                <Icon name="check" class={cx('icon')} />
              </span>
              <span class={cx('srOnly')} role="status">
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
              class={cx('switch')}
              aria-checked={checked}
              aria-label={label}
              aria-busy={pending}
              title={editable ? undefined : t('editLocked')}
              disabled={!editable || pending}
              onClick={() => {
                void actions.editCell(props.rowKey, column.key, !checked)
              }}
            >
              <span class={cx('switchThumb')} />
            </button>
            {status}
          </>
        )
      }

      if (!editable) return <>{slots.default?.()}</>

      const start = () => {
        actions.clearEditError(props.rowKey, column.key)
        cancelled = false
        draft.value = editDraft(type, value)
        editing.value = true
      }
      const finish = (next: string) => {
        editing.value = false
        if (next !== editDraft(type, value)) void actions.editCell(props.rowKey, column.key, next)
      }
      const onKeyDown = (event: KeyboardEvent) => {
        if (event.key === 'Escape') {
          cancelled = true
          editing.value = false
        } else if (event.key === 'Enter' && type !== 'select') {
          event.preventDefault()
          cancelled = true
          finish(draft.value)
        }
      }
      const focus = (element: unknown) => {
        if (element instanceof HTMLElement) element.focus()
      }

      if (editing.value) {
        return type === 'select' ? (
          <select
            ref={focus}
            class={cx('input', cx('editInput'))}
            aria-label={label}
            value={draft.value}
            onChange={(event: Event) => {
              cancelled = true
              finish((event.target as HTMLSelectElement).value)
            }}
            onKeydown={onKeyDown}
            onBlur={() => {
              editing.value = false
            }}
          >
            {column.edit?.options.map((option) => (
              <option key={option.value} value={option.value} selected={option.value === draft.value}>
                {option.label}
              </option>
            ))}
          </select>
        ) : (
          <input
            ref={focus}
            type={type === 'number' ? 'number' : type === 'date' ? 'date' : 'text'}
            class={cx('input', cx('editInput'))}
            aria-label={label}
            value={draft.value}
            onInput={(event: Event) => {
              draft.value = (event.target as HTMLInputElement).value
            }}
            onKeydown={onKeyDown}
            onBlur={() => {
              if (!cancelled) finish(draft.value)
            }}
          />
        )
      }

      return (
        <>
          <button
            type="button"
            class={cx('editButton')}
            aria-label={label}
            aria-busy={pending}
            disabled={pending}
            onClick={start}
          >
            {slots.default?.()}
            <Icon name="pencil" class={cx('icon')} />
          </button>
          {status}
        </>
      )
    }
  },
})

/** Header funnel button that opens a popover with this column's own filter (or its column search). */
export const ColumnFilter = defineComponent({
  name: 'DataTableColumnFilter',
  props: { ui, column: { type: Object as PropType<DataTableColumn>, required: true } },
  setup(props) {
    const pos = ref<{ top: number; left: number } | null>(null)
    const root = ref<HTMLElement | null>(null)
    const button = ref<HTMLButtonElement | null>(null)
    const close = (restoreFocus = false) => {
      pos.value = null
      if (restoreFocus) button.value?.focus()
    }
    const onPointer = (event: MouseEvent) => {
      if (pos.value && !root.value?.contains(event.target as Node)) pos.value = null
    }
    const onKey = (event: KeyboardEvent) => {
      if (pos.value && event.key === 'Escape') close(true)
    }
    const onMove = () => {
      pos.value = null
    }
    onMounted(() => {
      document.addEventListener('mousedown', onPointer)
      document.addEventListener('keydown', onKey)
      window.addEventListener('resize', onMove)
      window.addEventListener('scroll', onMove, true)
    })
    onBeforeUnmount(() => {
      document.removeEventListener('mousedown', onPointer)
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('resize', onMove)
      window.removeEventListener('scroll', onMove, true)
    })
    const toggle = () => {
      if (pos.value) return close()
      const rect = button.value?.getBoundingClientRect()
      if (rect)
        pos.value = { top: rect.bottom + 4, left: Math.max(8, Math.min(rect.left, window.innerWidth - 248)) }
    }

    return () => {
      const { state, actions, t, cx } = props.ui
      const column = props.column
      const active = column.key in state.filters || (state.columnSearch[column.key] ?? '') !== ''
      const label = t('columnFilter', { column: column.label })
      return (
        <span class={cx('columnFilter')} ref={root}>
          <button
            type="button"
            ref={button}
            class={cx('columnFilterButton')}
            aria-label={label}
            aria-haspopup="true"
            aria-expanded={pos.value !== null}
            data-active={active}
            onClick={toggle}
          >
            <Icon name="funnel" class={cx('icon')} />
          </button>
          {pos.value && (
            <div
              class={cx('columnFilterMenu')}
              role="group"
              aria-label={label}
              style={{ top: `${pos.value.top}px`, left: `${pos.value.left}px` }}
            >
              {column.filter ? (
                <FilterControl ui={props.ui} column={column} />
              ) : (
                <Field ui={props.ui} label={column.label}>
                  <input
                    type="search"
                    class={cx('input')}
                    placeholder={t('columnSearch', { column: column.label })}
                    value={state.columnSearch[column.key] ?? ''}
                    onInput={(event: Event) =>
                      actions.setColumnSearch(column.key, (event.target as HTMLInputElement).value)
                    }
                    ref={(element) => {
                      if (element) (element as HTMLInputElement).focus()
                    }}
                  />
                </Field>
              )}
            </div>
          )}
        </span>
      )
    }
  },
})

export const Filters = defineComponent({
  name: 'DataTableFilters',
  props: { ui },
  setup(props) {
    return () => {
      const filterable = props.ui.state.columns.filter((column) => column.filter)
      if (filterable.length === 0) return null
      return (
        <div class={props.ui.cx('filters')}>
          {filterable.map((column) => (
            <FilterControl key={column.key} ui={props.ui} column={column} />
          ))}
        </div>
      )
    }
  },
})

let sheetCounter = 0

/** A modal side panel: focus moves in, Tab is trapped, Escape and the overlay close it, focus returns on close. */
export const Sheet = defineComponent({
  name: 'DataTableSheet',
  props: {
    ui,
    open: { type: Boolean, default: false },
    title: { type: String, required: true },
    description: { type: String, default: undefined },
  },
  emits: { close: () => true },
  slots: Object as SlotsType<{ default?: () => VNodeChild; footer?: () => VNodeChild }>,
  setup(props, { emit, slots }) {
    const id = `idt-sheet-${++sheetCounter}`
    const panel = ref<HTMLElement | null>(null)
    let previous: HTMLElement | null = null
    let overflow: string | null = null

    function activate() {
      previous = document.activeElement as HTMLElement | null
      overflow = document.body.style.overflow
      document.body.style.overflow = 'hidden'
      void nextTick(() => {
        const element = panel.value
        if (element) (focusableIn(element)[0] ?? element).focus()
      })
    }

    function deactivate() {
      if (overflow !== null) document.body.style.overflow = overflow
      overflow = null
      previous?.focus?.()
      previous = null
    }

    watch(
      () => props.open,
      (open) => (open ? activate() : deactivate()),
    )
    onMounted(() => {
      if (props.open) activate()
    })
    onBeforeUnmount(() => {
      if (overflow !== null) deactivate()
    })

    return () => {
      if (!props.open) return null
      const { cx, t } = props.ui
      return (
        <div class="idt__sheet-root">
          <div class={cx('sheetOverlay')} onClick={() => emit('close')} aria-hidden="true" />
          <div
            ref={panel}
            role="dialog"
            aria-modal="true"
            aria-labelledby={`${id}-title`}
            aria-describedby={props.description ? `${id}-description` : undefined}
            tabindex={-1}
            class={cx('sheet')}
            onKeydown={(event: KeyboardEvent) => {
              if (event.key === 'Escape') {
                event.stopPropagation()
                emit('close')
                return
              }
              if (panel.value) trapTab(event, panel.value)
            }}
          >
            <div class={cx('sheetHeader')}>
              <div>
                <h2 id={`${id}-title`} class={cx('sheetTitle')}>
                  {props.title}
                </h2>
                {props.description && (
                  <p id={`${id}-description`} class={cx('sheetDescription')}>
                    {props.description}
                  </p>
                )}
              </div>
              <button
                type="button"
                class={cx('buttonGhost', 'idt__icon-button')}
                onClick={() => emit('close')}
                aria-label={t('close')}
              >
                <Icon name="x" class={cx('icon')} />
              </button>
            </div>
            <div class={cx('sheetBody')}>{slots.default?.()}</div>
            {slots.footer && <div class={cx('sheetFooter')}>{slots.footer()}</div>}
          </div>
        </div>
      )
    }
  },
})

/** The "Filters" button (with an active-count badge) and the sheet it opens. Renders nothing without filters. */
export const FiltersSheet = defineComponent({
  name: 'DataTableFiltersSheet',
  props: { ui },
  setup(props) {
    const open = ref(false)
    return () => {
      const { state, t, cx } = props.ui
      if (!state.columns.some((column) => column.filter)) return null
      return (
        <>
          <button
            type="button"
            class={cx('filterButton')}
            aria-haspopup="dialog"
            aria-expanded={open.value}
            onClick={() => {
              open.value = true
            }}
          >
            <Icon name="filter" class={cx('icon')} />
            {t('filters')}
            {state.activeFilters > 0 && <span class={cx('filterBadge')}>{state.activeFilters}</span>}
          </button>
          <Sheet
            ui={props.ui}
            open={open.value}
            onClose={() => {
              open.value = false
            }}
            title={t('filtersTitle')}
            description={t('filtersDescription')}
            v-slots={{
              default: () => <Filters ui={props.ui} />,
              footer: () => (
                <>
                  <button
                    type="button"
                    class={cx('buttonPrimary')}
                    onClick={() => {
                      open.value = false
                    }}
                  >
                    {t('showResults')}
                  </button>
                </>
              ),
            }}
          />
        </>
      )
    }
  },
})

export const PageSize = defineComponent({
  name: 'DataTablePageSize',
  props: { ui },
  setup(props) {
    return () => {
      const { state, actions, t, cx } = props.ui
      return (
        <label class={cx('pageSize')}>
          <span>{t('perPage')}</span>
          <select
            class={cx('input')}
            value={state.table.state.per_page}
            onChange={(event) => actions.setPerPage(Number(value(event)))}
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
  },
})

export const ClearButton = defineComponent({
  name: 'DataTableClearButton',
  props: { ui },
  setup(props) {
    return () => {
      const { state, actions, t, cx } = props.ui
      if (
        state.isDefault &&
        state.search === '' &&
        Object.keys(state.filters).length === 0 &&
        Object.keys(state.columnSearch).length === 0
      )
        return null
      return (
        <button type="button" class={cx('buttonGhost', cx('clear'))} onClick={actions.reset}>
          <Icon name="x" class={cx('icon')} />
          {t('reset')}
        </button>
      )
    }
  },
})

export const ColumnPicker = defineComponent({
  name: 'DataTableColumnPicker',
  props: { ui },
  setup(props) {
    const open = ref(false)
    const root = ref<HTMLElement | null>(null)
    const onPointer = (event: MouseEvent) => {
      if (open.value && !root.value?.contains(event.target as Node)) open.value = false
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') open.value = false
    }
    onMounted(() => {
      document.addEventListener('mousedown', onPointer)
      document.addEventListener('keydown', onKey)
    })
    onBeforeUnmount(() => {
      document.removeEventListener('mousedown', onPointer)
      document.removeEventListener('keydown', onKey)
    })

    return () => {
      const { state, actions, t, cx } = props.ui
      return (
        <div class={cx('columnPicker')} ref={root}>
          <button
            type="button"
            class={cx('button')}
            aria-expanded={open.value}
            aria-haspopup="true"
            onClick={() => {
              open.value = !open.value
            }}
          >
            <Icon name="sliders" class={cx('icon')} />
            {t('columns')}
          </button>
          {open.value && (
            <div class={cx('columnPickerMenu')} role="group" aria-label={t('columnsLabel')}>
              {state.columns.map((column, index) => (
                <div key={column.key} class={cx('pickerRow')}>
                  <label class="idt__option">
                    <input
                      type="checkbox"
                      class={cx('checkbox')}
                      checked={state.columnVisibility[column.key]}
                      onChange={() => actions.toggleColumn(column.key)}
                    />
                    <span>{column.label}</span>
                  </label>
                  <button
                    type="button"
                    class={cx('pickerMove')}
                    disabled={index === 0}
                    aria-label={t('moveColumnEarlier', { column: column.label })}
                    onClick={() => actions.moveColumn(column.key, -1)}
                  >
                    <Icon name="arrowUp" class={cx('icon')} />
                  </button>
                  <button
                    type="button"
                    class={cx('pickerMove')}
                    disabled={index === state.columns.length - 1}
                    aria-label={t('moveColumnLater', { column: column.label })}
                    onClick={() => actions.moveColumn(column.key, 1)}
                  >
                    <Icon name="arrowDown" class={cx('icon')} />
                  </button>
                </div>
              ))}
              {state.columnsCustomized && (
                <button type="button" class={cx('buttonGhost')} onClick={actions.resetColumns}>
                  <Icon name="rotateCcw" class={cx('icon')} />
                  {t('resetColumns')}
                </button>
              )}
            </div>
          )}
        </div>
      )
    }
  },
})

export const BulkBar = defineComponent({
  name: 'DataTableBulkBar',
  props: { ui },
  slots: Object as SlotsType<{ default?: () => VNodeChild }>,
  setup(props, { slots }) {
    return () => {
      const { state, actions, t, cx } = props.ui
      if (state.selected.length === 0) return null
      const label = t('selectedCount', { count: state.selected.length })
      return (
        <div class={cx('bulkBar')} role="region" aria-label={label}>
          <span>{label}</span>
          {slots.default?.()}
          <button type="button" class={cx('buttonGhost')} onClick={actions.clearSelection}>
            {t('clearSelection')}
          </button>
        </div>
      )
    }
  },
})

/** Left side of the footer: the selection count when rows are selected, otherwise the result range. */
export const Summary = defineComponent({
  name: 'DataTableSummary',
  props: { ui, selectable: { type: Boolean, default: false } },
  setup(props) {
    return () => (
      <span class={props.ui.cx('summary')}>
        {describeSummary(props.ui.state, props.ui.t, props.selectable)}
      </span>
    )
  },
})

/**
 * Infinite mode: asks for the next page as this marker nears the viewport, or the bounded scroll area given
 * as `root`. Render it INSIDE that scroll area, after the table: an observer only sees descendants of its
 * root, and a marker outside a clipping container is always "visible".
 */
export const InfiniteSentinel = defineComponent({
  name: 'DataTableInfiniteSentinel',
  props: { ui, root: { type: Object as PropType<HTMLElement | null>, default: null } },
  setup(props) {
    const sentinel = ref<HTMLElement | null>(null)
    let observer: IntersectionObserver | null = null

    const stop = () => {
      observer?.disconnect()
      observer = null
    }

    const start = () => {
      stop()
      const target = sentinel.value
      if (!target || !props.ui.state.pages.canNext || typeof IntersectionObserver === 'undefined') return
      observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) props.ui.actions.loadMore()
        },
        { root: props.root, rootMargin: '200px' },
      )
      observer.observe(target)
    }

    // Re-observe whenever the rows change; deliberately not keyed on `loading`, so a failed request does
    // not retry in a tight loop.
    watch(() => [props.ui.state.rows.length, props.ui.state.pages.canNext, props.root], start, {
      flush: 'post',
    })
    onMounted(start)
    onBeforeUnmount(stop)

    return () => <div ref={sentinel} class={props.ui.cx('sentinel')} aria-hidden="true" />
  },
})

/** Infinite mode: the "Load more" button (keyboard users, no IntersectionObserver) and the end-of-list note. */
export const LoadMore = defineComponent({
  name: 'DataTableLoadMore',
  props: { ui },
  setup(props) {
    return () => {
      const { state, actions, t, cx } = props.ui
      return (
        <div class={cx('more')}>
          {state.pages.canNext ? (
            <button
              type="button"
              class={cx('button')}
              disabled={state.loadingMore}
              onClick={() => actions.loadMore()}
            >
              {state.loadingMore ? t('loadingMore') : t('loadMore')}
            </button>
          ) : state.rows.length > 0 ? (
            <span class={cx('summary')}>{t('endOfResults')}</span>
          ) : null}
        </div>
      )
    }
  },
})

export const Pagination = defineComponent({
  name: 'DataTablePagination',
  props: { ui },
  setup(props) {
    return () => {
      const { state, actions, t, cx } = props.ui
      const { pages } = state
      return (
        <nav class={cx('pagination')} aria-label={t('pagination')}>
          {pages.current !== null && (
            <span class={cx('pages')}>
              {pages.last !== null
                ? t('page', { current: pages.current, last: pages.last })
                : t('pageNumber', { current: pages.current })}
            </span>
          )}
          <button
            type="button"
            class={cx('button')}
            disabled={!pages.canPrevious}
            onClick={() => actions.goTo(pages.previous)}
          >
            <Icon name="chevronLeft" class={cx('icon')} />
            {t('previous')}
          </button>
          <button
            type="button"
            class={cx('button')}
            disabled={!pages.canNext}
            onClick={() => actions.goTo(pages.next)}
          >
            {t('next')}
            <Icon name="chevronRight" class={cx('icon')} />
          </button>
        </nav>
      )
    }
  },
})

export const ExportLink = defineComponent({
  name: 'DataTableExportLink',
  props: { ui, url: { type: String, required: true } },
  setup(props) {
    return () => (
      <a
        class={props.ui.cx('button', props.ui.cx('export'))}
        href={buildExportUrl(props.ui.state.table, props.url)}
        download
      >
        <Icon name="download" class={props.ui.cx('icon')} />
        {props.ui.t('exportCsv')}
      </a>
    )
  },
})

/** Polite live region announcing results after a navigation; silent on the initial render. */
export const LiveStatus = defineComponent({
  name: 'DataTableLiveStatus',
  props: { ui },
  setup(props) {
    return () => {
      const { state, t, cx } = props.ui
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
        <div class={cx('srOnly')} role="status" aria-live="polite">
          {text}
        </div>
      )
    }
  },
})

/** Shown when the last row move could not be saved (the old order has been restored). */
export const ReorderNotice = defineComponent({
  name: 'DataTableReorderNotice',
  props: { ui },
  setup(props) {
    return () => {
      const { state, t, cx } = props.ui
      return state.reorder.failed ? (
        <div class={cx('notice')} role="alert">
          {t('reorderFailed')}
        </div>
      ) : null
    }
  },
})

/**
 * The drag handle of a row. Mouse, touch and pen: press and drag, release to drop. Keyboard: Space picks the
 * row up, arrows choose the slot, Space drops, Escape cancels. Rows are only reordered while the table is
 * sorted by the position column (ascending); otherwise the handle is disabled and says why.
 */
export const RowHandle = defineComponent({
  name: 'DataTableRowHandle',
  props: { ui, rowKey: { type: [String, Number] as PropType<RowKey>, required: true } },
  setup(props) {
    return () => {
      const { state, actions, t, cx } = props.ui
      const { reorder } = state
      const key = props.rowKey
      const moving = reorder.move?.key === key
      const column = state.columns.find((candidate) => candidate.key === reorder.column)
      const label = t('reorderRow', { label: String(key) })
      const disabled = !reorder.enabled || reorder.saving

      return (
        <button
          type="button"
          class={cx('handle')}
          aria-label={label}
          aria-pressed={moving}
          aria-disabled={disabled}
          title={
            reorder.enabled ? label : t('reorderHint', { column: column?.label ?? reorder.column ?? '' })
          }
          onPointerdown={(event: PointerEvent) => {
            if (disabled || event.button !== 0) return
            event.preventDefault()
            const handle = event.currentTarget as HTMLElement
            handle.focus()
            actions.startMove(key, 'pointer')
            beginPointerDrag(handle, event, {
              indexAt: (x, y) => indexAtPoint(x, y, 'data-idt-row'),
              onMove: actions.moveTo,
              onEnd: (commit) => (commit ? actions.commitMove() : actions.cancelMove()),
            })
          }}
          onKeydown={(event: KeyboardEvent) => {
            if (disabled) return
            handleMoveKey(event, {
              moving,
              axis: 'y',
              rtl: false,
              start: () => actions.startMove(key, 'keyboard'),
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
          <Icon name="grip" class={cx('icon')} />
        </button>
      )
    }
  },
})

/** A grip in a column header: drag it sideways to move the column, or use Space and the arrow keys. */
export const ColumnGrip = defineComponent({
  name: 'DataTableColumnGrip',
  props: { ui, column: { type: Object as PropType<DataTableColumn>, required: true } },
  setup(props) {
    return () => {
      const { state, actions, t, cx } = props.ui
      const column = props.column
      const moving = state.columnMove?.key === column.key
      const label = t('columnGrip', { column: column.label })

      return (
        <button
          type="button"
          class={cx('columnGrip')}
          aria-label={label}
          aria-pressed={moving}
          title={label}
          onPointerdown={(event: PointerEvent) => {
            if (event.button !== 0) return
            event.preventDefault()
            const handle = event.currentTarget as HTMLElement
            handle.focus()
            actions.startColumnMove(column.key, 'pointer')
            beginPointerDrag(handle, event, {
              indexAt: (x, y) => indexAtPoint(x, y, 'data-idt-col'),
              onMove: actions.moveColumnTo,
              onEnd: (commit) => (commit ? actions.commitColumnMove() : actions.cancelColumnMove()),
            })
          }}
          onKeydown={(event: KeyboardEvent) => {
            handleMoveKey(event, {
              moving,
              axis: 'x',
              rtl: isRtl(event.currentTarget as Element),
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
          <Icon name="grip" class={cx('icon')} />
        </button>
      )
    }
  },
})

export const DefaultCell = defineComponent({
  name: 'DataTableDefaultCell',
  props: {
    ui,
    row: { type: Object as PropType<object>, required: true },
    column: { type: Object as PropType<DataTableColumn>, required: true },
  },
  setup(props) {
    return () => {
      const { t, cx, locale } = props.ui
      const cell = describeCell(getCellValue(props.row, props.column.key), props.column, t, locale)
      if (cell.kind === 'link')
        return (
          <a class={cx('link')} href={cell.href} rel="noopener noreferrer">
            {cell.text}
          </a>
        )
      if (cell.kind === 'badge')
        return <span class={cx('badge', `idt__badge--${cell.tone}`)}>{cell.text}</span>
      return <>{cell.text}</>
    }
  },
})
