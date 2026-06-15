import { deepEqual } from './equal.js'
import type { DataTableKeys, DataTablePayload, DataTableSort, FilterValue } from './types.js'

export const DEFAULT_KEYS: DataTableKeys = {
  search: 'q',
  sort: 'sort',
  direction: 'dir',
  filters: 'filters',
  page: 'page',
  per_page: 'per_page',
  column_search: 'column_search',
  cursor: 'cursor',
}

/** The values one visit should carry for a table. */
export type QueryValues = {
  search: string
  sorts: DataTableSort[]
  perPage: number
  page: number
  filters: Record<string, FilterValue>
  columnSearch: Record<string, string>
  cursor: string
}

/** Sort list in the URL syntax: `name,-email` (a leading `-` is descending). */
export function formatSorts(sorts: DataTableSort[]): string {
  return sorts.map((sort) => (sort.direction === 'desc' ? '-' : '') + sort.column).join(',')
}

/** Sort keys of the current state, falling back to the single-sort fields of older servers. */
export function currentSorts(state: {
  sorts?: DataTableSort[]
  sort: string
  direction: 'asc' | 'desc'
}): DataTableSort[] {
  if (state.sorts) return state.sorts
  return state.sort ? [{ column: state.sort, direction: state.direction }] : []
}

function encodeKey(key: string): string {
  // Keep brackets literal so `filters[status][]` stays readable and PHP-parsable.
  return key.replace(/[^[\]A-Za-z0-9_.-]/g, (char) => encodeURIComponent(char))
}

function append(parts: string[], key: string, value: unknown): void {
  if (value === undefined || value === null) return
  if (Array.isArray(value)) {
    value.forEach((item) => append(parts, `${key}[]`, item))
  } else if (typeof value === 'object') {
    Object.entries(value as Record<string, unknown>).forEach(([name, item]) =>
      append(parts, `${key}[${name}]`, item),
    )
  } else {
    parts.push(`${encodeKey(key)}=${encodeURIComponent(String(value))}`)
  }
}

/** Serialize nested params using PHP-style bracket notation. */
export function serializeQuery(params: Record<string, unknown>): string {
  const parts: string[] = []
  Object.entries(params).forEach(([key, value]) => append(parts, key, value))
  return parts.join('&')
}

/** The search, sort, filter and column-search parameters shared by table visits and exports. */
function stateParams(table: DataTablePayload<object>, values: QueryValues): Record<string, unknown> {
  const keys = table.keys ?? DEFAULT_KEYS
  const defaults = table.defaults
  const params: Record<string, unknown> = {}

  if (values.search !== '') params[keys.search] = values.search

  if (!deepEqual(values.sorts, defaults?.sorts ?? [])) params[keys.sort] = formatSorts(values.sorts)

  if (!deepEqual(values.filters, defaults?.filters ?? {})) {
    params[keys.filters] = Object.keys(values.filters).length > 0 ? values.filters : ''
  }

  const columnSearch = Object.fromEntries(
    Object.entries(values.columnSearch).filter(([, text]) => text !== ''),
  )
  if (Object.keys(columnSearch).length > 0) params[keys.column_search] = columnSearch

  return params
}

/** The values currently applied to a table, as reported by the server. */
export function currentValues(table: DataTablePayload<object>): QueryValues {
  return {
    search: table.state.search,
    sorts: currentSorts(table.state),
    perPage: table.state.per_page,
    page: table.state.page,
    filters: table.state.filters,
    columnSearch: table.state.column_search ?? {},
    cursor: table.state.cursor ?? '',
  }
}

/**
 * Build the URL for a table visit.
 *
 * - Uses the key names the server reported (`table.keys`), so named tables and custom keys work.
 * - Omits values equal to the server defaults, keeping shared URLs short.
 * - Sends an explicit empty `sort=` / `filters=` when the user cleared a server default.
 * - Preserves query parameters that belong to other tables or to the page itself.
 *
 * `currentSearch` is the current `location.search`; pass `''` on the server or in tests.
 */
export function buildVisitUrl(
  table: DataTablePayload<object>,
  values: QueryValues,
  currentSearch = '',
): string {
  const keys = table.keys ?? DEFAULT_KEYS
  const defaults = table.defaults
  const own = new Set<string>(Object.values(keys))
  const ownParams = stateParams(table, values)

  if (values.perPage !== (defaults?.per_page ?? table.state.per_page) || defaults === undefined) {
    ownParams[keys.per_page] = values.perPage
  }
  if (values.page > 1) ownParams[keys.page] = values.page
  if (values.cursor !== '') ownParams[keys.cursor] = values.cursor

  // Foreign parameters: everything this table does not own.
  const foreign: string[] = []
  new URLSearchParams(currentSearch).forEach((value, key) => {
    if (!own.has(key.split('[')[0])) foreign.push(`${encodeKey(key)}=${encodeURIComponent(value)}`)
  })

  const query = [...foreign, serializeQuery(ownParams)].filter(Boolean).join('&')
  return query === '' ? table.meta.path : `${table.meta.path}?${query}`
}

/**
 * Build the URL of your CSV export route for the table's current search, sort and filters.
 * Pagination is left out on purpose: an export always covers the whole filtered result.
 * `exportPath` is your own route (for example `/users/export`).
 */
export function buildExportUrl(
  table: DataTablePayload<object>,
  exportPath: string,
  values: QueryValues = currentValues(table),
): string {
  const query = serializeQuery(stateParams(table, values))
  return query === '' ? exportPath : `${exportPath}${exportPath.includes('?') ? '&' : '?'}${query}`
}
