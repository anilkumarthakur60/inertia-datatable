import { displayValue } from './cell.js'
import type { Translator } from './messages.js'
import type { DataTableSnapshot } from './controller.js'
import type { DataTableColumn } from './types.js'

export type CellDescriptor =
  | { kind: 'text'; text: string }
  | { kind: 'link'; text: string; href: string }
  | { kind: 'badge'; text: string; tone: string }

const SAFE_PROTOCOLS = new Set(['http:', 'https:', 'mailto:', 'tel:'])

/** Returns the URL only when its protocol is on the allow-list (never `javascript:` and friends). */
export function safeHref(value: string): string | null {
  try {
    const url = new URL(value, 'https://placeholder.invalid')
    if (!SAFE_PROTOCOLS.has(url.protocol)) return null
    // Relative URLs resolve against the placeholder; keep them as written.
    return /^[a-z][a-z0-9+.-]*:/i.test(value) || value.startsWith('/') || value.startsWith('#') ? value : null
  } catch {
    return null
  }
}

function parseDate(value: unknown): Date | null {
  if (typeof value !== 'string' && typeof value !== 'number') return null
  if (typeof value === 'string') {
    const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
    // Date-only values are calendar dates: build them locally so time zones cannot shift the day.
    if (dateOnly) return new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]))
  }
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

function toBoolean(value: unknown): boolean | null {
  if (typeof value === 'boolean') return value
  if (value === 1 || value === '1' || value === 'true') return true
  if (value === 0 || value === '0' || value === 'false') return false
  return null
}

/**
 * Describe how a cell should be displayed from its column's `type`, formatting numbers and dates for
 * the locale. Unknown types and unparseable values fall back to plain text.
 */
export function describeCell(
  value: unknown,
  column: DataTableColumn,
  t: Translator,
  locale?: string,
): CellDescriptor {
  const fallback: CellDescriptor = { kind: 'text', text: displayValue(value) }
  if (value === null || value === undefined || value === '') return fallback

  try {
    switch (column.type) {
      case 'number': {
        const number =
          typeof value === 'number'
            ? value
            : typeof value === 'string' && value.trim() !== ''
              ? Number(value)
              : NaN
        if (Number.isNaN(number)) return fallback
        const currency = typeof column.meta?.currency === 'string' ? column.meta.currency : undefined
        return {
          kind: 'text',
          text: new Intl.NumberFormat(locale, currency ? { style: 'currency', currency } : undefined).format(
            number,
          ),
        }
      }
      case 'date':
      case 'datetime': {
        const date = parseDate(value)
        if (!date) return fallback
        const options: Intl.DateTimeFormatOptions =
          column.type === 'date' ? { dateStyle: 'medium' } : { dateStyle: 'medium', timeStyle: 'short' }
        return { kind: 'text', text: new Intl.DateTimeFormat(locale, options).format(date) }
      }
      case 'boolean': {
        const flag = toBoolean(value)
        return flag === null ? fallback : { kind: 'text', text: t(flag ? 'yes' : 'no') }
      }
      case 'badge':
        return {
          kind: 'badge',
          text: fallback.text,
          tone: fallback.text
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-|-$/g, ''),
        }
      case 'link': {
        const href = typeof value === 'string' ? safeHref(value) : null
        return href ? { kind: 'link', text: fallback.text, href } : fallback
      }
      default:
        return fallback
    }
  } catch {
    // Invalid locale or currency code: show the raw value rather than failing the render.
    return fallback
  }
}

/**
 * The footer text: the selection summary when rows are selected, otherwise the range (paged mode) or the
 * number of rows loaded so far (infinite mode). Shared by both adapters so they cannot drift.
 */
export function describeSummary<Row extends object>(
  state: Pick<DataTableSnapshot<Row>, 'pages' | 'rows' | 'rowKeys' | 'selected' | 'infinite' | 'table'>,
  t: Translator,
  selectable: boolean,
): string {
  const { pages } = state
  if (selectable && state.selected.length > 0)
    return t('selectionSummary', { selected: state.selected.length, rows: state.rowKeys.length })
  if (state.infinite) {
    return pages.total !== null
      ? t('summaryLoaded', { count: state.rows.length, total: pages.total })
      : t('summaryCount', { count: state.rows.length })
  }
  const { from, to } = state.table.meta
  if (pages.total !== null) return t('summary', { from: from ?? 0, to: to ?? 0, total: pages.total })
  return pages.mode === 'cursor'
    ? t('summaryCount', { count: state.rows.length })
    : t('summaryRange', { from: from ?? 0, to: to ?? 0 })
}

/**
 * Screen-reader text for a row or column move in progress, or the outcome of the last row move.
 * Empty when there is nothing to say.
 */
export function describeReorder<Row extends object>(
  state: Pick<DataTableSnapshot<Row>, 'reorder' | 'columnMove' | 'rows' | 'visibleColumns'>,
  t: Translator,
): string {
  const { move, event, failed } = state.reorder

  if (move) {
    const values = { label: String(move.key), position: move.to + 1, total: state.rows.length }
    return move.to === move.from ? t('reorderPickedUp', values) : t('reorderMoving', values)
  }

  const columnMove = state.columnMove
  if (columnMove) {
    const column = state.visibleColumns.find((candidate) => candidate.key === columnMove.key)
    const values = {
      column: column?.label ?? columnMove.key,
      position: columnMove.to + 1,
      total: state.visibleColumns.length,
    }
    return columnMove.to === columnMove.from ? t('columnPickedUp', values) : t('reorderMoving', values)
  }

  if (failed) return t('reorderFailed')
  if (event)
    return t(event.type === 'dropped' ? 'reorderDropped' : 'reorderCancelled', {
      position: event.position,
      total: event.total,
    })
  return ''
}
