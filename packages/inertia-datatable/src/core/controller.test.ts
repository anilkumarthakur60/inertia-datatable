import { afterEach, describe, expect, it, vi } from 'vitest'
import { DataTableController } from './controller.js'
import type { DataTablePayload, Navigator } from './types.js'

type Row = { id: number; name: string; status: string }

const table: DataTablePayload<Row> = {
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
  defaults: { sorts: [], filters: {}, per_page: 2 },
  data: [
    { id: 1, name: 'Ada', status: 'active' },
    { id: 2, name: 'Bob', status: 'inactive' },
  ],
  meta: {
    mode: 'length',
    current_page: 1,
    from: 1,
    last_page: 3,
    path: '/users',
    per_page: 2,
    to: 2,
    total: 5,
    has_more: true,
  },
  per_page_options: [2, 5],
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

describe('DataTableController', () => {
  afterEach(() => vi.useRealTimers())

  it('debounces search and keeps parameters owned by other tables', () => {
    vi.useFakeTimers()
    const navigate = vi.fn<Navigator>()
    const controller = new DataTableController(table, {
      navigate,
      debounce: 300,
      getLocationSearch: () => '?other_page=4',
    })

    controller.setSearch('Ada')
    vi.advanceTimersByTime(299)
    expect(navigate).not.toHaveBeenCalled()

    vi.advanceTimersByTime(1)
    expect(navigate).toHaveBeenCalledWith(
      '/users?other_page=4&users_q=Ada',
      expect.objectContaining({ preserveState: true, replace: true }),
    )
    controller.dispose()
  })

  it('builds visits from filters, sorts, and page targets using namespaced keys', () => {
    const navigate = vi.fn<Navigator>()
    const controller = new DataTableController(table, {
      navigate,
      getLocationSearch: () => '?other_page=4',
    })

    controller.setFilter('status', 'active')
    expect(navigate).toHaveBeenLastCalledWith(
      '/users?other_page=4&users_filters[status]=active',
      expect.any(Object),
    )

    controller.toggleSort('name')
    expect(navigate).toHaveBeenLastCalledWith(
      '/users?other_page=4&users_sort=name&users_filters[status]=active',
      expect.any(Object),
    )

    controller.goTo({ page: 2 })
    expect(navigate).toHaveBeenLastCalledWith(
      '/users?other_page=4&users_filters[status]=active&users_page=2',
      expect.any(Object),
    )
  })

  it('tracks page selection and reports selected row keys', () => {
    const onSelectionChange = vi.fn()
    const controller = new DataTableController(table, { navigate: vi.fn(), onSelectionChange })

    controller.toggleRow(1)
    controller.toggleRow(2)

    expect(controller.getSnapshot().pageSelection).toBe('all')
    expect(controller.getSnapshot().selected).toEqual([1, 2])
    expect(onSelectionChange).toHaveBeenLastCalledWith([1, 2])
  })
})
