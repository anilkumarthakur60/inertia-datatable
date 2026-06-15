import type { DataTableColumn } from './types.js'

/** Columns rendered by default: everything the server did not mark hidden. */
export function visibleColumns(columns: DataTableColumn[]): DataTableColumn[] {
  return columns.filter((column) => !column.hidden)
}

/** Inline style for a header or body cell, from the column's alignment and width hints. */
export function columnStyle(column: DataTableColumn): {
  textAlign?: 'start' | 'center' | 'end'
  width?: string
} {
  const style: { textAlign?: 'start' | 'center' | 'end'; width?: string } = {}
  if (column.align && column.align !== 'start') style.textAlign = column.align
  if (column.width) style.width = column.width
  return style
}
