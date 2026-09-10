import { describe, expect, it } from 'vitest'
import { rowNumber } from './pagination.js'
import type { DataTableMeta } from './types.js'

const meta = (from: number | null): DataTableMeta =>
  ({
    mode: 'length',
    current_page: 2,
    from,
    last_page: 5,
    path: '/',
    per_page: 10,
    to: null,
    total: 50,
  }) as DataTableMeta

describe('rowNumber', () => {
  it('continues across pages', () => {
    expect(rowNumber(meta(11), 0)).toBe(11)
    expect(rowNumber(meta(11), 9)).toBe(20)
  })
  it('numbers from 1 in infinite mode and when the page has no start (cursor)', () => {
    expect(rowNumber(meta(11), 14, true)).toBe(15)
    expect(rowNumber(meta(null), 2)).toBe(3)
  })
})
