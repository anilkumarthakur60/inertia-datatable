import type { DataTableMeta } from './types.js'

export type PageTarget = { page?: number; cursor?: string }

export type PageControls = {
  mode: DataTableMeta['mode']
  canPrevious: boolean
  canNext: boolean
  previous: PageTarget
  next: PageTarget
  /** Current and last page numbers; null when the mode cannot know them. */
  current: number | null
  last: number | null
  /** Total rows, only for length pagination. */
  total: number | null
}

/**
 * Previous/next behavior for every pagination mode, so adapters stay mode-agnostic.
 * Length: page numbers. Simple: page numbers with `has_more`. Cursor: opaque cursors.
 */
export function pageControls(meta: DataTableMeta): PageControls {
  if (meta.mode === 'cursor') {
    return {
      mode: 'cursor',
      canPrevious: Boolean(meta.prev_cursor),
      canNext: Boolean(meta.next_cursor),
      previous: { cursor: meta.prev_cursor ?? '' },
      next: { cursor: meta.next_cursor ?? '' },
      current: null,
      last: null,
      total: null,
    }
  }

  const current = meta.current_page ?? 1

  return {
    mode: meta.mode,
    canPrevious: current > 1,
    canNext: meta.mode === 'length' ? current < (meta.last_page ?? current) : meta.has_more,
    previous: { page: current - 1 },
    next: { page: current + 1 },
    current,
    last: meta.last_page,
    total: meta.total,
  }
}

/**
 * The serial number shown for a row. Normal pages continue across pages (page 2 of 10 starts at 11);
 * infinite mode and cursor pagination number from 1 over the rows currently loaded.
 */
export function rowNumber(meta: DataTableMeta, index: number, infinite = false): number {
  const start = infinite || meta.from === null ? 1 : meta.from
  return start + index
}
