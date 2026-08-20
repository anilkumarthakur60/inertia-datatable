/** @jsxImportSource react */
import { Fragment, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  columnStyle,
  colorVariables,
  createClassResolver,
  rowNumber,
  themeAttribute,
  type ClassResolver,
  createTranslator,
  getCellValue,
  resolveMessages,
  type DataTableColumn,
  type DataTableController,
  type DataTableProps,
  type DataTableSnapshot,
  type PreferenceStorage,
  type RowKey,
  type RowMenuItem,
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
  type CellContext,
  type PartContext,
} from './parts.js'
import { useDataTable } from './useDataTable.js'

export type ReactDataTableProps<Row extends object> = DataTableProps<Row> & {
  selected?: readonly RowKey[]
  onSelectionChange?: (keys: RowKey[]) => void
  storage?: PreferenceStorage | null
  storageKey?: string
  /** Replace the content of cells in specific columns. */
  cells?: Record<string, (context: CellContext<Row>) => ReactNode>
  /** Extra cell at the end of every row (buttons, menus). */
  /** A built-in chevron column that opens and closes `renderExpanded` for each row. */
  expandToggle?: boolean
  /** A three-dot menu per row. Return the items for that row (empty hides the menu). */
  rowMenu?: (row: Row) => RowMenuItem[]
  rowActions?: (
    row: Row,
    context: { state: DataTableSnapshot<Row>; actions: DataTableController<Row> },
  ) => ReactNode
  /** Content shown below a row when `expanded(row)` is true. */
  renderExpanded?: (row: Row) => ReactNode
  expanded?: (row: Row) => boolean
  /** Replace the empty state. */
  empty?: ReactNode
  /** Extra toolbar content. */
  toolbar?: (context: { state: DataTableSnapshot<Row>; actions: DataTableController<Row> }) => ReactNode
  /** Buttons inside the selection bar. */
  bulkActions?: (context: { state: DataTableSnapshot<Row>; actions: DataTableController<Row> }) => ReactNode
  /** A funnel button in each filterable column's header that opens that column's filter (or column search). */
  columnSearch?: boolean
}

export function DataTable<Row extends object>(props: ReactDataTableProps<Row>) {
  const {
    table,
    searchPlaceholder,
    exportUrl,
    debounce = 300,
    preserveScroll,
    preserveState,
    replace,
    only,
    rowKey,
    navigate,
    selected,
    onSelectionChange,
    storage,
    storageKey,
    messages,
    locale,
    classNames,
    unstyled,
    selectable,
    columnPicker,
    cells,
    rowActions,
    rowMenu,
    expandToggle,
    renderExpanded,
    expanded,
    empty,
    toolbar,
    bulkActions,
    columnSearch,
    infinite,
    maxHeight,
    reorderColumns,
    rowNumbers,
    sendReorder,
    onReordered,
    sendEdit,
    onEdited,
    theme,
    colors,
  } = props

  const { state, actions } = useDataTable(table, {
    debounce,
    preserveScroll,
    preserveState,
    replace,
    only,
    rowKey,
    navigate,
    infinite,
    sendReorder,
    onReordered,
    sendEdit,
    onEdited,
    selected,
    onSelectionChange,
    storage,
    storageKey,
  })
  const scrollRef = useRef<HTMLDivElement>(null)
  const [openRows, setOpenRows] = useState<RowKey[]>([])

  const t = useMemo(() => createTranslator(resolveMessages(messages), locale), [messages, locale])
  const cx = useMemo(() => createClassResolver(classNames, unstyled), [classNames, unstyled])
  const ui: PartContext<Row> = { state, actions, t, cx, locale }
  const columns = state.visibleColumns
  const draggable = state.reorder.available
  const span =
    columns.length +
    (selectable ? 1 : 0) +
    (rowNumbers ? 1 : 0) +
    (rowActions || rowMenu ? 1 : 0) +
    (expandToggle ? 1 : 0) +
    (draggable ? 1 : 0)

  const ariaSort = (column: DataTableColumn) => {
    if (!column.sortable) return undefined
    const sort = state.sorts.find((candidate) => candidate.column === column.key)
    return sort
      ? sort.direction === 'asc'
        ? ('ascending' as const)
        : ('descending' as const)
      : ('none' as const)
  }

  return (
    <section
      className={cx('root', state.loading && 'idt--loading')}
      aria-label={t('tableLabel')}
      aria-busy={state.loading}
      dir={props.dir}
      data-idt-theme={themeAttribute(theme)}
      style={colorVariables(colors) as React.CSSProperties | undefined}
    >
      <div className={cx('toolbar')}>
        <div className="idt__toolbar-group">
          <SearchBox ui={ui} placeholder={searchPlaceholder} />
          <FiltersSheet ui={ui} />
          <ClearButton ui={ui} />
        </div>
        <div className="idt__toolbar-group">
          {toolbar?.({ state, actions })}
          {exportUrl && <ExportLink ui={ui} url={exportUrl} />}
          {columnPicker && <ColumnPicker ui={ui} />}
        </div>
      </div>

      <ReorderNotice ui={ui} />
      {selectable && <BulkBar ui={ui}>{bulkActions?.({ state, actions })}</BulkBar>}

      <div
        ref={scrollRef}
        className={cx('scroll', maxHeight && cx('scrollBounded'))}
        style={maxHeight ? { maxHeight } : undefined}
      >
        <table className={cx('table')}>
          <thead>
            <tr>
              {expandToggle && (
                <th scope="col" className={cx('expandCell')}>
                  <span className={cx('srOnly')}>{t('expandHeader')}</span>
                </th>
              )}
              {draggable && (
                <th scope="col" className={cx('handleCell')}>
                  <span className={cx('srOnly')}>{t('reorderHeader')}</span>
                </th>
              )}
              {selectable && (
                <th scope="col" className={cx('selectCell')}>
                  <input
                    type="checkbox"
                    className={cx('checkbox')}
                    aria-label={t('selectAll')}
                    checked={state.pageSelection === 'all'}
                    ref={(element) => {
                      if (element) element.indeterminate = state.pageSelection === 'some'
                    }}
                    onChange={actions.togglePage}
                  />
                </th>
              )}
              {rowNumbers && (
                <th scope="col" className={cx('numberCell')}>
                  {t('rowNumber')}
                </th>
              )}
              {columns.map((column, columnIndex) => {
                const sort = state.sorts.find((candidate) => candidate.column === column.key)
                const priority = state.sorts.length > 1 && sort ? state.sorts.indexOf(sort) + 1 : null
                return (
                  <th
                    scope="col"
                    key={column.key}
                    data-idt-col={columnIndex}
                    className={cx('headerCell', columnDropClass(state.columnMove, columnIndex, cx))}
                    style={columnStyle(column)}
                    title={column.description ?? undefined}
                    aria-sort={ariaSort(column)}
                  >
                    {reorderColumns && <ColumnGrip ui={ui} column={column} />}
                    {column.sortable ? (
                      <button
                        type="button"
                        className={cx('sortButton')}
                        onClick={(event) => actions.toggleSort(column.key, event.shiftKey)}
                      >
                        {column.label}
                        <Icon
                          name={sort ? (sort.direction === 'asc' ? 'sortAsc' : 'sortDesc') : 'sortNone'}
                          className={cx('icon')}
                        />
                        {priority !== null && (
                          <span className="idt__sort-priority" aria-hidden="true">
                            {priority}
                          </span>
                        )}
                      </button>
                    ) : (
                      column.label
                    )}
                    {columnSearch && (column.filter || column.column_searchable) && (
                      <ColumnFilter ui={ui} column={column} />
                    )}
                  </th>
                )
              })}
              {(rowActions || rowMenu) && (
                <th scope="col" className={cx('actionsCell')}>
                  <span className={cx('srOnly')}>{t('actions')}</span>
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {state.rows.map((row, index) => {
              const key = actions.getRowKey(row)
              const isSelected = key !== undefined && state.selected.includes(key)
              const open =
                (expanded?.(row) === true || (key !== undefined && openRows.includes(key))) &&
                renderExpanded !== undefined
              return (
                <Fragment key={String(key ?? index)}>
                  <tr
                    data-idt-row={index}
                    className={cx(
                      'row',
                      isSelected && cx('rowSelected'),
                      state.reorder.move?.key === key && cx('rowMoving'),
                      rowDropClass(state.reorder.move, index, cx),
                    )}
                    aria-selected={selectable ? isSelected : undefined}
                  >
                    {expandToggle && (
                      <td className={cx('expandCell')}>
                        {key !== undefined && renderExpanded && (
                          <ExpandToggle
                            ui={ui}
                            open={open}
                            onToggle={() =>
                              setOpenRows(
                                open ? openRows.filter((candidate) => candidate !== key) : [...openRows, key],
                              )
                            }
                          />
                        )}
                      </td>
                    )}
                    {draggable && (
                      <td className={cx('handleCell')}>
                        {key !== undefined && <RowHandle ui={ui} rowKey={key} />}
                      </td>
                    )}
                    {selectable && (
                      <td className={cx('selectCell')}>
                        {key !== undefined && (
                          <input
                            type="checkbox"
                            className={cx('checkbox')}
                            aria-label={t('selectRow', { label: String(key) })}
                            checked={isSelected}
                            onChange={() => actions.toggleRow(key)}
                          />
                        )}
                      </td>
                    )}
                    {rowNumbers && (
                      <td className={cx('numberCell')}>
                        {rowNumber(state.table.meta, index, state.infinite)}
                      </td>
                    )}
                    {columns.map((column) => {
                      const defaultContent = <DefaultCell ui={ui} row={row} column={column} />
                      const custom = cells?.[column.key]
                      return (
                        <td key={column.key} className={cx('cell')} style={columnStyle(column)}>
                          {custom ? (
                            custom({
                              row,
                              value: getCellValue(row, column.key),
                              column,
                              defaultContent,
                              index,
                              number: rowNumber(state.table.meta, index, state.infinite),
                            })
                          ) : column.edit && state.edit.available && key !== undefined ? (
                            <EditableCell ui={ui} row={row} column={column} rowKey={key}>
                              {defaultContent}
                            </EditableCell>
                          ) : (
                            defaultContent
                          )}
                        </td>
                      )
                    })}
                    {(rowActions || rowMenu) && (
                      <td className={cx('actionsCell')}>
                        {rowActions?.(row, { state, actions })}
                        {rowMenu &&
                          (() => {
                            const items = rowMenu(row)
                            return items.length > 0 ? <RowMenu ui={ui} items={items} /> : null
                          })()}
                      </td>
                    )}
                  </tr>
                  {open && (
                    <tr className={cx('expandedRow')}>
                      <td colSpan={span}>{renderExpanded(row)}</td>
                    </tr>
                  )}
                </Fragment>
              )
            })}
            {state.rows.length === 0 && (
              <tr>
                <td colSpan={Math.max(span, 1)} className={cx('empty')}>
                  {empty ?? t('empty')}
                </td>
              </tr>
            )}
          </tbody>
        </table>
        {infinite && <InfiniteSentinel ui={ui} scrollRef={maxHeight ? scrollRef : undefined} />}
      </div>

      {infinite && <LoadMore ui={ui} />}
      <div className={cx('footer')}>
        <Summary ui={ui} selectable={selectable} />
        {!infinite && (
          <div className={cx('footerControls')}>
            <PageSize ui={ui} />
            <Pagination ui={ui} />
          </div>
        )}
      </div>
      <LiveStatus ui={ui} />
    </section>
  )
}

/** The row that shows the drop indicator: the slot the picked-up row would land in. */
function rowDropClass(
  move: DataTableSnapshot<object>['reorder']['move'],
  index: number,
  cx: ClassResolver,
): string | false {
  if (!move || move.to === move.from || move.to !== index) return false
  return cx(move.to > move.from ? 'dropAfter' : 'dropBefore')
}

function columnDropClass(
  move: DataTableSnapshot<object>['columnMove'],
  index: number,
  cx: ClassResolver,
): string | false {
  if (!move || move.to === move.from || move.to !== index) return false
  return cx(move.to > move.from ? 'columnDropAfter' : 'columnDropBefore')
}
