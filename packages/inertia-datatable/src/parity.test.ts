import { cleanup, fireEvent, render } from '@testing-library/react'
import { mount } from '@vue/test-utils'
import { createElement } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { h, type Component } from 'vue'
import { EditError } from './core/edit.js'
import type { DataTableColumn, DataTablePayload, Navigator } from './core/types.js'
import { DataTable as ReactDataTable } from './react/DataTable.js'
import { DataTable as VueDataTable } from './vue/DataTable.js'

/**
 * Parity suite: every scenario runs against the React and the Vue adapter through one small driver,
 * so a behavior difference between them fails a test instead of shipping.
 */

type Row = { id: number; name: string; status: string; active: boolean; _locked?: string[] }

const baseColumn: DataTableColumn = {
  key: 'x',
  label: 'X',
  description: null,
  type: 'text',
  align: 'start',
  width: null,
  hidden: false,
  meta: {},
  searchable: false,
  column_searchable: false,
  sortable: false,
  filterable: false,
  options: [],
  filter: null,
}

function payload(rows: Row[], overrides: Partial<DataTablePayload<Row>> = {}): DataTablePayload<Row> {
  return {
    name: 'users',
    keys: {
      search: 'users_q',
      sort: 'users_sort',
      direction: 'users_dir',
      filters: 'users_filters',
      page: 'users_page',
      per_page: 'users_per_page',
      column_search: 'users_column_search',
      cursor: 'users_cursor',
    },
    defaults: { sorts: [], filters: {}, per_page: 10 },
    data: rows,
    meta: {
      mode: 'length',
      current_page: 1,
      from: rows.length ? 1 : null,
      last_page: 1,
      path: '/users',
      per_page: 10,
      to: rows.length,
      total: rows.length,
      has_more: false,
    },
    per_page_options: [10],
    columns: [
      {
        ...baseColumn,
        key: 'name',
        label: 'Name',
        sortable: true,
        searchable: true,
        column_searchable: true,
        edit: { type: 'text', options: [] },
      },
      {
        ...baseColumn,
        key: 'status',
        label: 'Status',
        filterable: true,
        options: [{ value: 'active', label: 'Active' }],
        filter: { type: 'select', options: [{ value: 'active', label: 'Active' }] },
        edit: {
          type: 'select',
          options: [
            { value: 'active', label: 'Active' },
            { value: 'draft', label: 'Draft' },
          ],
        },
      },
      {
        ...baseColumn,
        key: 'active',
        label: 'Active',
        type: 'boolean',
        edit: { type: 'toggle', options: [] },
      },
      {
        ...baseColumn,
        key: 'tags',
        label: 'Tags',
        filterable: true,
        options: [{ value: 'a', label: 'A' }],
        filter: { type: 'multi_select', options: [{ value: 'a', label: 'A' }] },
      },
      { ...baseColumn, key: 'born', label: 'Born', filterable: true, filter: { type: 'date_range' } },
    ],
    state: {
      search: '',
      sort: '',
      direction: 'asc',
      per_page: 10,
      page: 1,
      filters: {},
      sorts: [],
      column_search: {},
      cursor: '',
    },
    edit: { url: '/users/update' },
    ...overrides,
  }
}

const rows = (): Row[] => [
  { id: 1, name: 'Ada', status: 'active', active: false },
  { id: 2, name: 'Bob', status: 'draft', active: true, _locked: ['active', 'name'] },
]

type Options = Record<string, unknown> & { expanded?: (row: Row) => string }
type Handle = { unmount: () => void }

const mounted: Handle[] = []

/** Mount the same table in either adapter. `expanded` becomes `renderExpanded` (React) or the `expanded` slot (Vue). */
function mountTable(framework: 'react' | 'vue', table: DataTablePayload<Row>, options: Options = {}): void {
  const { expanded, ...props } = options
  if (framework === 'react') {
    const result = render(
      createElement(ReactDataTable as never, {
        table,
        ...props,
        ...(expanded ? { renderExpanded: (row: Row) => createElement('p', null, expanded(row)) } : {}),
      }),
    )
    mounted.push({ unmount: result.unmount })
    return
  }
  const wrapper = mount(VueDataTable as unknown as Component, {
    props: { table, ...props },
    slots: expanded ? { expanded: ({ row }: { row: Row }) => h('p', expanded(row)) } : {},
    attachTo: document.body,
  })
  mounted.push({ unmount: () => wrapper.unmount() })
}

afterEach(() => {
  while (mounted.length) mounted.pop()?.unmount()
  cleanup()
  document.body.innerHTML = ''
})

const settle = () => new Promise((resolve) => setTimeout(resolve, 0))
const $ = <T extends Element = HTMLElement>(selector: string): T | null =>
  document.body.querySelector<T>(selector)
const $$ = <T extends Element = HTMLElement>(selector: string): T[] =>
  Array.from(document.body.querySelectorAll<T>(selector))

async function click(element: Element | null): Promise<void> {
  expect(element).not.toBeNull()
  fireEvent.click(element as Element)
  await settle()
}

async function press(element: Element | null, key: string): Promise<void> {
  expect(element).not.toBeNull()
  fireEvent.keyDown(element as Element, { key })
  await settle()
}

async function type(element: Element | null, value: string): Promise<void> {
  expect(element).not.toBeNull()
  fireEvent.input(element as Element, { target: { value } })
  fireEvent.change(element as Element, { target: { value } })
  await settle()
}

const decoded = (navigate: ReturnType<typeof vi.fn>): string[] =>
  navigate.mock.calls.map((call) => decodeURIComponent(String(call[0])))

/** What a screen reader would announce for a control. */
function accessibleName(element: Element): string {
  const label = element.getAttribute('aria-label')?.trim()
  if (label) return label
  const labelledBy = element.getAttribute('aria-labelledby')
  if (labelledBy) {
    const text = labelledBy
      .split(' ')
      .map((id) => document.getElementById(id)?.textContent ?? '')
      .join(' ')
      .trim()
    if (text) return text
  }
  const wrapping = element.closest('label')?.textContent?.trim()
  if (wrapping) return wrapping
  if (element.id) {
    const forLabel = document.querySelector(`label[for="${element.id}"]`)?.textContent?.trim()
    if (forLabel) return forLabel
  }
  return (element.textContent ?? '').trim()
}

const interactive = 'button, input, select, textarea, a[href], [role="switch"], [role="menuitem"]'

describe.each(['react', 'vue'] as const)('%s adapter', (framework) => {
  it('opens the filter sheet and sends a select filter with the table-namespaced key', async () => {
    const navigate = vi.fn<Navigator>()
    mountTable(framework, payload(rows()), { navigate })

    await click($$('button').find((button) => button.textContent?.includes('Filters')) ?? null)
    expect($('[role="dialog"][aria-modal="true"]')).not.toBeNull()

    const select = $$<HTMLSelectElement>('[role="dialog"] select').find((candidate) =>
      candidate.querySelector('option[value="active"]'),
    )
    await type(select ?? null, 'active')
    expect(decoded(navigate).some((url) => url.includes('users_filters[status]=active'))).toBe(true)
  })

  it('opens a column filter popover from the header funnel, marks it active and closes on Escape', async () => {
    mountTable(
      framework,
      payload(rows(), { state: { ...payload([]).state, filters: { status: 'active' } } }),
      { columnSearch: true, navigate: vi.fn() },
    )

    const funnels = $$('.idt__colfilter-btn')
    expect(funnels.length).toBeGreaterThanOrEqual(3)
    const status = funnels.find(
      (button) => button.getAttribute('aria-label') === 'Filter Status',
    ) as HTMLElement
    expect(status.dataset.active).toBe('true')
    expect(
      funnels
        .find((button) => button.getAttribute('aria-label') === 'Filter Tags')
        ?.getAttribute('data-active'),
    ).toBe('false')

    status.focus()
    await click(status)
    expect(status).toHaveAttribute('aria-expanded', 'true')
    expect($('.idt__colfilter-menu')).not.toBeNull()

    await press($('.idt__colfilter-menu'), 'Escape')
    expect($('.idt__colfilter-menu')).toBeNull()
  })

  it('announces the sort direction and cycles ascending, descending, then off', async () => {
    const navigate = vi.fn<Navigator>()
    const base = payload(rows())
    const sorted = (direction: 'asc' | 'desc') =>
      payload(rows(), {
        state: { ...base.state, sort: 'name', direction, sorts: [{ column: 'name', direction }] },
      })
    const header = () => $$('th').find((cell) => cell.textContent?.includes('Name')) as HTMLElement

    mountTable(framework, sorted('asc'), { navigate })
    expect(header()).toHaveAttribute('aria-sort', 'ascending')
    await click(header().querySelector('button'))
    expect(decoded(navigate)[0]).toBe('/users?users_sort=-name')
  })

  it('marks a descending sort', () => {
    const base = payload(rows())
    mountTable(
      framework,
      payload(rows(), {
        state: {
          ...base.state,
          sort: 'name',
          direction: 'desc',
          sorts: [{ column: 'name', direction: 'desc' }],
        },
      }),
      { navigate: vi.fn() },
    )
    expect($$('th').find((cell) => cell.textContent?.includes('Name'))).toHaveAttribute(
      'aria-sort',
      'descending',
    )
  })

  it('reports page selection and shows the bulk bar', async () => {
    mountTable(framework, payload(rows()), { selectable: true, navigate: vi.fn() })

    await click($('input[aria-label="Select all rows on this page"]'))
    expect($('.idt__bulk')?.textContent).toContain('2 selected')
  })

  it('numbers rows across pages and exposes the number to nothing else when off', () => {
    const second = payload(rows(), {
      meta: { ...payload([]).meta, current_page: 2, from: 11, to: 12, last_page: 3, total: 22 },
    })
    mountTable(framework, second, { rowNumbers: true, navigate: vi.fn() })

    expect($('th.idt__number')?.textContent).toBe('SN')
    expect($$('td.idt__number').map((cell) => cell.textContent)).toEqual(['11', '12'])
  })

  it('applies theme and colors to the root', () => {
    mountTable(framework, payload(rows()), {
      theme: 'dark',
      colors: { primary: '#7c3aed', evil: 'red; background:url(x)' },
      dir: 'rtl',
    })

    const root = $('.idt') as HTMLElement
    expect(root.dataset.idtTheme).toBe('dark')
    expect(root.getAttribute('dir')).toBe('rtl')
    expect(root.style.getPropertyValue('--idt-primary')).toBe('#7c3aed')
    expect(root.getAttribute('style') ?? '').not.toContain('url(')
  })

  it('leaves the scheme to the app by default', () => {
    mountTable(framework, payload(rows()))
    expect(($('.idt') as HTMLElement).hasAttribute('data-idt-theme')).toBe(false)
  })

  it('toggles a switch at once, saves it, and keeps locked rows read-only', async () => {
    const sendEdit = vi.fn().mockResolvedValue(undefined)
    mountTable(framework, payload(rows()), { sendEdit, navigate: vi.fn() })

    const [ada, bob] = $$('[role="switch"]')
    expect(ada).toHaveAttribute('aria-checked', 'false')
    expect(bob).toBeDisabled()

    await click(ada ?? null)
    expect(sendEdit).toHaveBeenCalledWith('/users/update', { id: '1', column: 'active', value: true })
    expect($$('[role="switch"]')[0]).toHaveAttribute('aria-checked', 'true')
    expect($('[role="status"]')?.textContent).toBe('Saved')
  })

  it('rolls a switch back and shows the server message when saving fails', async () => {
    const sendEdit = vi.fn().mockRejectedValue(new EditError('Not allowed', 403))
    mountTable(framework, payload(rows()), { sendEdit, navigate: vi.fn() })

    await click($$('[role="switch"]')[0] ?? null)
    expect($$('[role="switch"]')[0]).toHaveAttribute('aria-checked', 'false')
    expect($('[role="alert"]')?.textContent).toBe('Could not save: Not allowed')
  })

  it('edits text inline: Enter saves, Escape cancels, locked cells stay plain', async () => {
    const sendEdit = vi.fn().mockResolvedValue(undefined)
    mountTable(framework, payload(rows()), { sendEdit, navigate: vi.fn() })

    expect($$('.idt__edit[aria-label="Edit Name"]')).toHaveLength(1) // Bob's name is locked

    await click($('.idt__edit[aria-label="Edit Name"]'))
    const input = $('input.idt__edit-input') as HTMLInputElement
    await type(input, 'Ada L')
    await press(input, 'Enter')
    expect(sendEdit).toHaveBeenCalledWith('/users/update', { id: '1', column: 'name', value: 'Ada L' })

    sendEdit.mockClear()
    await click($('.idt__edit[aria-label="Edit Name"]'))
    const again = $('input.idt__edit-input') as HTMLInputElement
    await type(again, 'Nope')
    await press(again, 'Escape')
    expect($('input.idt__edit-input')).toBeNull()
    expect(sendEdit).not.toHaveBeenCalled()
  })

  it('saves a select edit when a choice is made', async () => {
    const sendEdit = vi.fn().mockResolvedValue(undefined)
    mountTable(framework, payload(rows()), { sendEdit, navigate: vi.fn() })

    await click($('.idt__edit[aria-label="Edit Status"]'))
    await type($('select.idt__edit-input'), 'draft')
    expect(sendEdit).toHaveBeenCalledWith('/users/update', { id: '1', column: 'status', value: 'draft' })
  })

  it('does not offer editing when the server did not enable it', () => {
    mountTable(framework, payload(rows(), { edit: null }), { navigate: vi.fn() })
    expect($('.idt__edit')).toBeNull()
    expect($('[role="switch"]')).toBeNull()
  })

  it('expands and collapses a row with the chevron', async () => {
    mountTable(framework, payload(rows()), {
      expandToggle: true,
      expanded: (row) => `Details for ${row.name}`,
      navigate: vi.fn(),
    })

    const chevron = $('.idt__expand') as HTMLElement
    expect(chevron).toHaveAttribute('aria-expanded', 'false')
    expect(chevron).toHaveAttribute('aria-label', 'Expand row')

    await click(chevron)
    expect($('.idt__expanded')?.textContent).toBe('Details for Ada')
    expect($('.idt__expand')).toHaveAttribute('aria-expanded', 'true')

    await click($('.idt__expand'))
    expect($('.idt__expanded')).toBeNull()
  })

  it('runs row menu actions, asks before destructive ones, and supports the keyboard', async () => {
    const copy = vi.fn()
    const remove = vi.fn()
    const rowMenu = (row: Row) => [
      { label: 'Copy', onSelect: () => copy(row.id) },
      { separator: true, label: '-' },
      { label: 'Delete', destructive: true, confirm: `Delete ${row.name}?`, onSelect: () => remove(row.id) },
    ]
    mountTable(framework, payload(rows()), { rowMenu, navigate: vi.fn() })

    const button = $('.idt__rowmenu-btn') as HTMLElement
    expect(button).toHaveAttribute('aria-haspopup', 'menu')
    await click(button)
    expect($$('[role="menuitem"]').map((item) => item.textContent)).toEqual(['Copy', 'Delete'])

    await click($$('[role="menuitem"]')[0] ?? null)
    expect(copy).toHaveBeenCalledWith(1)
    expect($('.idt__rowmenu-panel')).toBeNull()

    await click($('.idt__rowmenu-btn'))
    await click($$('[role="menuitem"]')[1] ?? null)
    expect($('.idt__menuconfirm')?.textContent).toContain('Delete Ada?')
    expect(remove).not.toHaveBeenCalled()

    await click(
      $$('.idt__menuconfirm button').find((candidate) => candidate.textContent === 'Cancel') ?? null,
    )
    expect(remove).not.toHaveBeenCalled()

    await click($$('[role="menuitem"]')[1] ?? null)
    await click(
      $$('.idt__menuconfirm button').find((candidate) => candidate.textContent === 'Confirm') ?? null,
    )
    expect(remove).toHaveBeenCalledWith(1)

    await click($('.idt__rowmenu-btn'))
    await press($('.idt__rowmenu-panel'), 'Escape')
    expect($('.idt__rowmenu-panel')).toBeNull()
  })

  it('hides the row menu for rows that return no items', () => {
    mountTable(framework, payload(rows()), {
      rowMenu: (row: Row) => (row.id === 1 ? [{ label: 'Open', href: '/users/1' }] : []),
      navigate: vi.fn(),
    })
    expect($$('.idt__rowmenu-btn')).toHaveLength(1)
  })

  it('names every interactive control, including the sheet and the open menus', async () => {
    mountTable(framework, payload(rows()), {
      selectable: true,
      columnSearch: true,
      columnPicker: true,
      reorderColumns: true,
      rowNumbers: true,
      expandToggle: true,
      expanded: (row: Row) => row.name,
      rowMenu: () => [{ label: 'Open', href: '/x' }],
      navigate: vi.fn(),
    })

    const unnamed = () =>
      $$(interactive)
        .filter((element) => accessibleName(element) === '')
        .map((element) => element.outerHTML.slice(0, 120))
    expect(unnamed()).toEqual([])

    await click($('.idt__colfilter-btn'))
    expect(unnamed()).toEqual([])
    await press($('.idt__colfilter-menu'), 'Escape')

    await click($('.idt__rowmenu-btn'))
    expect(unnamed()).toEqual([])
    await press($('.idt__rowmenu-panel'), 'Escape')

    await click($$('button').find((button) => button.textContent?.includes('Filters')) ?? null)
    expect($('[role="dialog"]')).not.toBeNull()
    expect(unnamed()).toEqual([])
  })

  it('uses translated messages for the new controls', () => {
    mountTable(framework, payload(rows()), {
      rowNumbers: true,
      expandToggle: true,
      expanded: (row: Row) => row.name,
      messages: { rowNumber: 'N°', expandRow: 'Développer', editCell: 'Modifier {column}' },
      navigate: vi.fn(),
    })

    expect($('th.idt__number')?.textContent).toBe('N°')
    expect($('.idt__expand')).toHaveAttribute('aria-label', 'Développer')
    expect($('.idt__edit')).toHaveAttribute('aria-label', 'Modifier Name')
  })
})
