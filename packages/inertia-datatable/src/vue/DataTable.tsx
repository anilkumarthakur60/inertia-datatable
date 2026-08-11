import { computed, defineComponent, ref, type PropType, type SlotsType, type VNodeChild } from 'vue'
import {
  columnStyle,
  colorVariables,
  createClassResolver,
  rowNumber,
  themeAttribute,
  type DataTableColors,
  type ClassResolver,
  createTranslator,
  getCellValue,
  resolveMessages,
  type DataTableClassNames,
  type DataTableColumn,
  type DataTableMessages,
  type DataTableSnapshot,
  type EditSender,
  type ControllerOptions,
  type ReorderSender,
  type RowMenuItem,
  type DataTablePayload,
  type Navigator,
  type PreferenceStorage,
  type RowKey,
} from '../core/index.js'
import {
  BulkBar,
  ClearButton,
  ColumnFilter,
  ColumnPicker,
  DefaultCell,
  EditableCell,
  ExpandToggle,
  RowMenu,
  ExportLink,
  FiltersSheet,
  Icon,
  ColumnGrip,
  InfiniteSentinel,
  LiveStatus,
  LoadMore,
  PageSize,
  Pagination,
  ReorderNotice,
  RowHandle,
  SearchBox,
  Summary,
  type PartContext,
} from './parts.js'
import { useDataTable } from './useDataTable.js'

type Row = object
const flag = { type: Boolean as PropType<boolean | undefined>, default: undefined }

/**
 * Slots: `cell-{column key}` ({ row, value, column }), `row-actions` ({ row }), `expanded` ({ row }),
 * `empty`, `toolbar`, `bulk-actions`, each receiving `{ state, actions }` where it makes sense.
 */
export const DataTable = defineComponent({
  name: 'DataTable',
  props: {
    table: { type: Object as PropType<DataTablePayload<object>>, required: true },
    searchPlaceholder: { type: String, default: undefined },
    exportUrl: { type: String, default: undefined },
    debounce: { type: Number, default: 300 },
    preserveScroll: flag,
    preserveState: flag,
    replace: flag,
    only: { type: Array as PropType<string[] | undefined>, default: undefined },
    rowKey: {
      type: [String, Function] as PropType<string | ((row: Row) => RowKey) | undefined>,
      default: undefined,
    },
    navigate: { type: Function as PropType<Navigator | undefined>, default: undefined },
    selectable: flag,
    columnPicker: flag,
    columnSearch: flag,
    unstyled: flag,
    selected: { type: Array as PropType<RowKey[] | undefined>, default: undefined },
    storage: { type: Object as PropType<PreferenceStorage | null | undefined>, default: undefined },
    storageKey: { type: String, default: undefined },
    messages: { type: Object as PropType<Partial<DataTableMessages> | undefined>, default: undefined },
    locale: { type: String, default: undefined },
    classNames: { type: Object as PropType<DataTableClassNames | undefined>, default: undefined },
    dir: { type: String as PropType<'ltr' | 'rtl' | 'auto' | undefined>, default: undefined },
    expanded: { type: Function as PropType<((row: Row) => boolean) | undefined>, default: undefined },
    infinite: flag,
    reorderColumns: flag,
    rowNumbers: flag,
    expandToggle: flag,
    rowMenu: { type: Function as PropType<((row: Row) => RowMenuItem[]) | undefined>, default: undefined },
    theme: { type: String as PropType<'auto' | 'light' | 'dark' | 'system' | undefined>, default: undefined },
    colors: { type: Object as PropType<DataTableColors | undefined>, default: undefined },
    sendReorder: { type: Function as PropType<ReorderSender | undefined>, default: undefined },
    onReordered: { type: Function as PropType<((keys: RowKey[]) => void) | undefined>, default: undefined },
    sendEdit: { type: Function as PropType<EditSender | undefined>, default: undefined },
    onEdited: { type: Function as PropType<ControllerOptions<object>['onEdited']>, default: undefined },
    maxHeight: { type: String, default: undefined },
  },
  emits: { 'update:selected': (keys: RowKey[]) => Array.isArray(keys) },
  // Named slots have different payload shapes, so their shared declaration stays deliberately loose.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  slots: Object as SlotsType<Record<string, ((scope: any) => VNodeChild) | undefined>>,
  setup(props, { emit, slots }) {
    const { state, actions } = useDataTable(
      () => props.table,
      () => ({
        debounce: props.debounce,
        preserveScroll: props.preserveScroll,
        preserveState: props.preserveState,
        replace: props.replace,
        only: props.only,
        rowKey: props.rowKey,
        navigate: props.navigate,
        infinite: props.infinite,
        sendReorder: props.sendReorder,
        onReordered: props.onReordered,
        sendEdit: props.sendEdit,
        onEdited: props.onEdited,
        selected: props.selected,
        onSelectionChange: (keys: RowKey[]) => emit('update:selected', keys),
        storage: props.storage,
        storageKey: props.storageKey,
      }),
    )

    const scrollEl = ref<HTMLElement | null>(null)
    const openRows = ref<RowKey[]>([])
    const t = computed(() => createTranslator(resolveMessages(props.messages), props.locale))
    const cx = computed(() => createClassResolver(props.classNames, props.unstyled === true))

    return () => {
      const snapshot = state.value
      const ui: PartContext = { state: snapshot, actions, t: t.value, cx: cx.value, locale: props.locale }
      const { t: tr, cx: c } = { t: t.value, cx: cx.value }
      const columns = snapshot.visibleColumns
      const selectable = props.selectable === true
      const hasActions = slots['row-actions'] !== undefined || props.rowMenu !== undefined
      const draggable = snapshot.reorder.available
      const span =
        columns.length +
        (selectable ? 1 : 0) +
        (props.rowNumbers ? 1 : 0) +
        (hasActions ? 1 : 0) +
        (draggable ? 1 : 0) +
        (props.expandToggle ? 1 : 0)
      const scope = { state: snapshot, actions }

      const ariaSort = (column: DataTableColumn) => {
        if (!column.sortable) return undefined
        const sort = snapshot.sorts.find((candidate) => candidate.column === column.key)
        return sort ? (sort.direction === 'asc' ? 'ascending' : 'descending') : 'none'
      }

      return (
        <section
          class={c('root', snapshot.loading && 'idt--loading')}
          aria-label={tr('tableLabel')}
          aria-busy={snapshot.loading}
          dir={props.dir}
          data-idt-theme={themeAttribute(props.theme)}
          style={colorVariables(props.colors)}
        >
          <div class={c('toolbar')}>
            <div class="idt__toolbar-group">
              <SearchBox ui={ui} placeholder={props.searchPlaceholder} />
              <FiltersSheet ui={ui} />
              <ClearButton ui={ui} />
            </div>
            <div class="idt__toolbar-group">
              {slots.toolbar?.(scope)}
              {props.exportUrl && <ExportLink ui={ui} url={props.exportUrl} />}
              {props.columnPicker && <ColumnPicker ui={ui} />}
            </div>
          </div>

          <ReorderNotice ui={ui} />
          {selectable && <BulkBar ui={ui} v-slots={{ default: () => slots['bulk-actions']?.(scope) }} />}

          <div
            ref={scrollEl}
            class={c('scroll', props.maxHeight && c('scrollBounded'))}
            style={props.maxHeight ? { maxHeight: props.maxHeight } : undefined}
          >
            <table class={c('table')}>
              <thead>
                <tr>
                  {props.expandToggle && (
                    <th scope="col" class={c('expandCell')}>
                      <span class={c('srOnly')}>{tr('expandHeader')}</span>
                    </th>
                  )}
                  {draggable && (
                    <th scope="col" class={c('handleCell')}>
                      <span class={c('srOnly')}>{tr('reorderHeader')}</span>
                    </th>
                  )}
                  {selectable && (
                    <th scope="col" class={c('selectCell')}>
                      <input
                        type="checkbox"
                        class={c('checkbox')}
                        aria-label={tr('selectAll')}
                        checked={snapshot.pageSelection === 'all'}
                        ref={(element) => {
                          if (element)
                            (element as HTMLInputElement).indeterminate = snapshot.pageSelection === 'some'
                        }}
                        onChange={actions.togglePage}
                      />
                    </th>
                  )}
                  {props.rowNumbers && (
                    <th scope="col" class={c('numberCell')}>
                      {tr('rowNumber')}
                    </th>
                  )}
                  {columns.map((column, columnIndex) => {
                    const sort = snapshot.sorts.find((candidate) => candidate.column === column.key)
                    const priority =
                      snapshot.sorts.length > 1 && sort ? snapshot.sorts.indexOf(sort) + 1 : null
                    return (
                      <th
                        key={column.key}
                        scope="col"
                        data-idt-col={columnIndex}
                        class={c('headerCell', columnDropClass(snapshot.columnMove, columnIndex, c))}
                        style={columnStyle(column)}
                        title={column.description ?? undefined}
                        aria-sort={ariaSort(column)}
                      >
                        {props.reorderColumns && <ColumnGrip ui={ui} column={column} />}
                        {column.sortable ? (
                          <button
                            type="button"
                            class={c('sortButton')}
                            onClick={(event: MouseEvent) => actions.toggleSort(column.key, event.shiftKey)}
                          >
                            {column.label}
                            <Icon
                              name={sort ? (sort.direction === 'asc' ? 'sortAsc' : 'sortDesc') : 'sortNone'}
                              class={c('icon')}
                            />
                            {priority !== null && (
                              <span class="idt__sort-priority" aria-hidden="true">
                                {priority}
                              </span>
                            )}
                          </button>
                        ) : (
                          column.label
                        )}
                        {props.columnSearch && (column.filter || column.column_searchable) && (
                          <ColumnFilter ui={ui} column={column} />
                        )}
                      </th>
                    )
                  })}
                  {hasActions && (
                    <th scope="col" class={c('actionsCell')}>
                      <span class={c('srOnly')}>{tr('actions')}</span>
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {snapshot.rows.flatMap((row, index) => {
                  const key = actions.getRowKey(row)
                  const isSelected = key !== undefined && snapshot.selected.includes(key)
                  const open =
                    (props.expanded?.(row) === true || (key !== undefined && openRows.value.includes(key))) &&
                    slots.expanded !== undefined
                  const id = String(key ?? index)
                  return [
                    <tr
                      key={id}
                      data-idt-row={index}
                      class={c(
                        'row',
                        isSelected && c('rowSelected'),
                        snapshot.reorder.move?.key === key && c('rowMoving'),
                        rowDropClass(snapshot.reorder.move, index, c),
                      )}
                      aria-selected={selectable ? isSelected : undefined}
                    >
                      {props.expandToggle && (
                        <td class={c('expandCell')}>
                          {key !== undefined && slots.expanded && (
                            <ExpandToggle
                              ui={ui}
                              open={open}
                              onToggle={() => {
                                openRows.value = open
                                  ? openRows.value.filter((candidate) => candidate !== key)
                                  : [...openRows.value, key]
                              }}
                            />
                          )}
                        </td>
                      )}
                      {draggable && (
                        <td class={c('handleCell')}>
                          {key !== undefined && <RowHandle ui={ui} rowKey={key} />}
                        </td>
                      )}
                      {selectable && (
                        <td class={c('selectCell')}>
                          {key !== undefined && (
                            <input
                              type="checkbox"
                              class={c('checkbox')}
                              aria-label={tr('selectRow', { label: String(key) })}
                              checked={isSelected}
                              onChange={() => actions.toggleRow(key)}
                            />
                          )}
                        </td>
                      )}
                      {props.rowNumbers && (
                        <td class={c('numberCell')}>
                          {rowNumber(snapshot.table.meta, index, snapshot.infinite)}
                        </td>
                      )}
                      {columns.map((column) => {
                        const custom = slots[`cell-${column.key}`]
                        return (
                          <td key={column.key} class={c('cell')} style={columnStyle(column)}>
                            {custom ? (
                              custom({
                                row,
                                value: getCellValue(row, column.key),
                                column,
                                index,
                                number: rowNumber(snapshot.table.meta, index, snapshot.infinite),
                              })
                            ) : column.edit && snapshot.edit.available && key !== undefined ? (
                              <EditableCell
                                ui={ui}
                                row={row}
                                column={column}
                                rowKey={key}
                                v-slots={{ default: () => <DefaultCell ui={ui} row={row} column={column} /> }}
                              />
                            ) : (
                              <DefaultCell ui={ui} row={row} column={column} />
                            )}
                          </td>
                        )
                      })}
                      {hasActions && (
                        <td class={c('actionsCell')}>
                          {slots['row-actions']?.({ row, ...scope })}
                          {props.rowMenu &&
                            (() => {
                              const items = props.rowMenu!(row)
                              return items.length > 0 ? <RowMenu ui={ui} items={items} /> : null
                            })()}
                        </td>
                      )}
                    </tr>,
                    ...(open
                      ? [
                          <tr key={`${id}:expanded`} class={c('expandedRow')}>
                            <td colspan={span}>{slots.expanded?.({ row })}</td>
                          </tr>,
                        ]
                      : []),
                  ]
                })}
                {snapshot.rows.length === 0 && (
                  <tr>
                    <td colspan={Math.max(span, 1)} class={c('empty')}>
                      {slots.empty ? slots.empty(scope) : tr('empty')}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            {props.infinite && <InfiniteSentinel ui={ui} root={props.maxHeight ? scrollEl.value : null} />}
          </div>

          {props.infinite && <LoadMore ui={ui} />}
          <div class={c('footer')}>
            <Summary ui={ui} selectable={selectable} />
            {!props.infinite && (
              <div class={c('footerControls')}>
                <PageSize ui={ui} />
                <Pagination ui={ui} />
              </div>
            )}
          </div>
          <LiveStatus ui={ui} />
        </section>
      )
    }
  },
})

/** The row that shows the drop indicator: the slot the picked-up row would land in. */
function rowDropClass(
  move: DataTableSnapshot<object>['reorder']['move'],
  index: number,
  c: ClassResolver,
): string | false {
  if (!move || move.to === move.from || move.to !== index) return false
  return c(move.to > move.from ? 'dropAfter' : 'dropBefore')
}

function columnDropClass(
  move: DataTableSnapshot<object>['columnMove'],
  index: number,
  c: ClassResolver,
): string | false {
  if (!move || move.to === move.from || move.to !== index) return false
  return c(move.to > move.from ? 'columnDropAfter' : 'columnDropBefore')
}
