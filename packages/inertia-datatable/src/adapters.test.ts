import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { createElement } from 'react'
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import { DataTable as ReactDataTable } from './react/DataTable.js'
import { DataTable as VueDataTable } from './vue/DataTable.js'
import type { DataTablePayload, Navigator } from './core/types.js'

type Row = { id: number; name: string; status: string }

function makeTable(rows: Row[]): DataTablePayload<Row> {
  return {
    name: 'users',
    defaults: { sorts: [], filters: {}, per_page: 2 },
    data: rows,
    meta: {
      mode: 'length',
      current_page: 1,
      from: rows.length ? 1 : null,
      last_page: rows.length ? 1 : 0,
      path: '/users',
      per_page: 2,
      to: rows.length,
      total: rows.length,
      has_more: false,
    },
    per_page_options: [2],
    columns: [
      {
        key: 'name',
        label: 'Name',
        description: null,
        type: 'text',
        align: 'start',
        width: null,
        hidden: false,
        meta: {},
        searchable: true,
        column_searchable: true,
        sortable: true,
        filterable: false,
        options: [],
        filter: null,
      },
      {
        key: 'status',
        label: 'Status',
        description: null,
        type: 'text',
        align: 'start',
        width: null,
        hidden: false,
        meta: {},
        searchable: false,
        column_searchable: false,
        sortable: false,
        filterable: true,
        options: [{ value: 'active', label: 'Active' }],
        filter: { type: 'select', options: [{ value: 'active', label: 'Active' }] },
      },
    ],
    state: {
      search: '',
      sort: '',
      direction: 'asc',
      per_page: 2,
      page: 1,
      filters: {},
      sorts: [],
      column_search: {},
      cursor: '',
    },
  }
}

afterEach(cleanup)

describe('framework adapters', () => {
  it('renders accessible React table controls and keeps sorting navigable', () => {
    const navigate = vi.fn<Navigator>()
    render(
      createElement(ReactDataTable, {
        table: makeTable([{ id: 1, name: 'Ada', status: 'active' }]),
        selectable: true,
        columnSearch: true,
        navigate,
        cells: { name: ({ value }) => createElement('strong', null, String(value)) },
      }),
    )

    expect(screen.getByRole('region', { name: 'Data table' })).toHaveAttribute('aria-busy', 'false')
    expect(screen.getByRole('searchbox', { name: 'Search table' })).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'Select all rows on this page' })).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: /Name/ })).toHaveAttribute('aria-sort', 'none')
    expect(screen.getByText('Ada').closest('strong')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('columnheader', { name: /Name/ }).querySelector('button')!)
    expect(navigate).toHaveBeenCalledWith('/users?sort=name', expect.any(Object))

    fireEvent.click(screen.getByRole('button', { name: 'Filters' }))
    expect(screen.getByRole('dialog')).toHaveAttribute('aria-modal', 'true')
  })

  it('renders the same accessible controls and custom cell slot in Vue', async () => {
    const navigate = vi.fn<Navigator>()
    const wrapper = mount(VueDataTable, {
      props: {
        table: makeTable([{ id: 1, name: 'Ada', status: 'active' }]),
        selectable: true,
        columnSearch: true,
        navigate,
      },
      slots: {
        'cell-name': ({ value }: { value: unknown }) => h('strong', String(value)),
      },
    })

    expect(wrapper.get('section[aria-label="Data table"]').attributes('aria-busy')).toBe('false')
    expect(wrapper.get('input[type="search"]').element.closest('label')?.textContent).toContain(
      'Search table',
    )
    expect(wrapper.find('input[aria-label="Select all rows on this page"]').exists()).toBe(true)
    expect(wrapper.get('th[aria-sort="none"]').text()).toContain('Name')
    expect(wrapper.get('td strong').text()).toBe('Ada')

    await wrapper.get('button.idt__sort').trigger('click')
    expect(navigate).toHaveBeenCalledWith('/users?sort=name', expect.any(Object))

    await wrapper
      .findAll('button')
      .find((button) => button.text().includes('Filters'))
      ?.trigger('click')
    expect(wrapper.find('[role="dialog"][aria-modal="true"]').exists()).toBe(true)
    wrapper.unmount()
  })

  it('shows equivalent empty states for both adapters', () => {
    const table = makeTable([])
    const react = render(createElement(ReactDataTable, { table }))
    expect(screen.getByText('No records found.')).toBeInTheDocument()
    react.unmount()

    const vue = mount(VueDataTable, { props: { table } })
    expect(vue.text()).toContain('No records found.')
    vue.unmount()
  })
})
