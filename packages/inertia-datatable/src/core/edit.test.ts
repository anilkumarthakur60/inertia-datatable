import { describe, expect, it, vi } from 'vitest'
import { DataTableController } from './controller.js'
import { EditError, cellId, coerceEditValue, isCellEditable } from './edit.js'
import type { DataTableColumn, DataTablePayload } from './types.js'

type Row = { id: number; name: string; active: boolean; qty: number; _locked?: string[] }

const column = (key: string, type: 'text' | 'number' | 'toggle'): DataTableColumn =>
  ({
    key,
    label: key,
    type: 'text',
    edit: { type, options: [] },
    options: [],
    filter: null,
  }) as unknown as DataTableColumn

function table(rows: Row[], edit = true): DataTablePayload<Row> {
  return {
    data: rows,
    meta: {
      mode: 'length',
      current_page: 1,
      from: 1,
      last_page: 1,
      path: '/',
      per_page: 10,
      to: rows.length,
      total: rows.length,
    },
    per_page_options: [10],
    columns: [column('name', 'text'), column('active', 'toggle'), column('qty', 'number')],
    defaults: { per_page: 10, sort: '' },
    state: { search: '', filters: {}, sort: '', page: 1, per_page: 10 },
    edit: edit ? { url: '/items/update' } : null,
  } as unknown as DataTablePayload<Row>
}

const rows = (): Row[] => [
  { id: 1, name: 'a', active: false, qty: 1 },
  { id: 2, name: 'b', active: false, qty: 2, _locked: ['name'] },
]
const make = (
  sendEdit: ConstructorParameters<typeof DataTableController<Row>>[1]['sendEdit'],
  t = table(rows()),
) => new DataTableController<Row>(t, { navigate: vi.fn(), sendEdit } as never)

describe('editCell', () => {
  it('shows the value at once and keeps the saved row', async () => {
    let resolve!: (v: unknown) => void
    const controller = make(() => new Promise((r) => (resolve = r)) as never)
    const done = controller.editCell(1, 'active', true)

    expect(controller.getSnapshot().rows[0]?.active).toBe(true)
    expect(controller.getSnapshot().edit.pending).toEqual([cellId(1, 'active')])

    resolve({ id: '1', column: 'active', value: true, row: { id: 1, name: 'a', active: true, qty: 1 } })
    expect(await done).toBe(true)
    expect(controller.getSnapshot().edit.pending).toEqual([])
    expect(controller.getSnapshot().edit.saved).toEqual([cellId(1, 'active')])
    expect(controller.getSnapshot().rows[0]?.active).toBe(true)
  })

  it('sends the id as a string and numbers as numbers', async () => {
    const send = vi.fn().mockResolvedValue(undefined)
    await make(send).editCell(1, 'qty', '7')
    expect(send).toHaveBeenCalledWith('/items/update', { id: '1', column: 'qty', value: 7 })
  })

  it('restores the old value and reports the server message when saving fails', async () => {
    const controller = make(() => Promise.reject(new EditError('Too big', 422)))
    expect(await controller.editCell(1, 'qty', 500)).toBe(false)

    const snapshot = controller.getSnapshot()
    expect(snapshot.rows[0]?.qty).toBe(1)
    expect(snapshot.edit.errors[cellId(1, 'qty')]).toBe('Too big')
    controller.clearEditError(1, 'qty')
    expect(controller.getSnapshot().edit.errors).toEqual({})
  })

  it('ignores locked cells, unknown columns, tables without editing and double saves', async () => {
    const send = vi.fn().mockResolvedValue(undefined)
    expect(await make(send).editCell(2, 'name', 'x')).toBe(false) // locked row
    expect(await make(send).editCell(1, 'nope', 'x')).toBe(false)
    expect(await make(send, table(rows(), false)).editCell(1, 'name', 'x')).toBe(false)
    expect(send).not.toHaveBeenCalled()

    let resolve!: () => void
    const slow = vi.fn(() => new Promise<void>((r) => (resolve = r)))
    const controller = make(slow)
    const first = controller.editCell(1, 'name', 'x')
    expect(await controller.editCell(1, 'name', 'y')).toBe(false)
    resolve()
    await first
    expect(slow).toHaveBeenCalledTimes(1)
  })

  it('lets a fresh server payload replace the shown values', async () => {
    const controller = make(vi.fn().mockResolvedValue(undefined))
    await controller.editCell(1, 'name', 'edited')
    controller.setTable(table([{ id: 1, name: 'server', active: false, qty: 1 }]))
    expect(controller.getSnapshot().rows[0]?.name).toBe('server')
  })
})

describe('helpers', () => {
  it('coerces values for the wire', () => {
    expect(coerceEditValue('toggle', 'true')).toBe(true)
    expect(coerceEditValue('toggle', 0)).toBe(false)
    expect(coerceEditValue('number', '')).toBeNull()
    expect(coerceEditValue('number', '3.5')).toBe(3.5)
    expect(coerceEditValue('text', 'x')).toBe('x')
  })

  it('knows locked cells', () => {
    expect(isCellEditable({ _locked: ['name'] }, column('name', 'text'))).toBe(false)
    expect(isCellEditable({ _locked: ['name'] }, column('qty', 'number'))).toBe(true)
    expect(isCellEditable({}, { key: 'x' } as DataTableColumn)).toBe(false)
  })
})
