/** Every built-in string, with its English default. Override any subset with the `messages` option. */
export const defaultMessages = {
  tableLabel: 'Data table',
  search: 'Search table',
  searchPlaceholder: 'Search...',
  columnSearch: 'Search {column}',
  columnFilter: 'Filter {column}',
  expandHeader: 'Expand',
  rowMenu: 'Row actions',
  confirmTitle: 'Are you sure?',
  confirm: 'Confirm',
  cancel: 'Cancel',
  editCell: 'Edit {column}',
  editLocked: 'This cannot be edited',
  editFailed: 'Could not save: {message}',
  editFailedGeneric: 'Could not save. Try again.',
  saved: 'Saved',
  filter: 'Filter {column}',
  filterAll: 'All {column}',
  dateFrom: '{column}: from',
  dateTo: '{column}: to',
  filters: 'Filters',
  filtersTitle: 'Filters',
  filtersDescription: 'Narrow down the results. Changes apply immediately.',
  showResults: 'Show results',
  close: 'Close',
  clearFilters: 'Clear filters',
  reset: 'Reset',
  perPage: 'Rows per page',
  perPageOption: '{count} per page',
  sortBy: 'Sort by {column}',
  selectRow: 'Select row {label}',
  selectAll: 'Select all rows on this page',
  selectedCount: '{count} selected',
  selectionSummary: '{selected} of {rows} row(s) selected.',
  clearSelection: 'Clear selection',
  reorderHeader: 'Reorder',
  rowNumber: 'SN',
  reorderRow: 'Reorder {label}',
  reorderHint: 'Sort by {column} (ascending) to reorder rows.',
  reorderPickedUp:
    'Picked up {label}, position {position} of {total}. Use the arrow keys to move, Space to drop, Escape to cancel.',
  reorderMoving: 'Position {position} of {total}.',
  reorderDropped: 'Dropped at position {position} of {total}.',
  reorderCancelled: 'Reorder cancelled.',
  reorderFailed: 'The new order could not be saved.',
  columnGrip: 'Move column {column}',
  columnPickedUp:
    'Picked up column {column}, position {position} of {total}. Use the arrow keys to move, Space to drop, Escape to cancel.',
  moveColumnEarlier: 'Move {column} earlier',
  moveColumnLater: 'Move {column} later',
  resetColumns: 'Reset columns',
  columns: 'Columns',
  columnsLabel: 'Show or hide columns',
  exportCsv: 'Export CSV',
  empty: 'No records found.',
  loading: 'Loading…',
  summary: 'Showing {from} to {to} of {total} results',
  summaryRange: 'Showing {from} to {to}',
  summaryCount: '{count} results',
  summaryLoaded: 'Showing {count} of {total} results',
  loadMore: 'Load more',
  loadingMore: 'Loading…',
  endOfResults: 'You have reached the end.',
  previous: 'Previous',
  next: 'Next',
  page: 'Page {current} of {last}',
  pageNumber: 'Page {current}',
  pagination: 'Pagination',
  expandRow: 'Expand row',
  collapseRow: 'Collapse row',
  actions: 'Actions',
  yes: 'Yes',
  no: 'No',
  statusLoading: 'Loading results',
  statusResults: '{count} results',
  statusEmpty: 'No results found',
} as const

export type DataTableMessages = { -readonly [Key in keyof typeof defaultMessages]: string }

export type MessageParams = Record<string, string | number>

export type Translator = (key: keyof DataTableMessages, params?: MessageParams) => string

/** Defaults with the given overrides applied. Unknown keys are ignored. */
export function resolveMessages(overrides?: Partial<DataTableMessages>): DataTableMessages {
  const messages: DataTableMessages = { ...defaultMessages }
  if (overrides) {
    for (const key of Object.keys(defaultMessages) as (keyof DataTableMessages)[]) {
      const value = overrides[key]
      if (typeof value === 'string') messages[key] = value
    }
  }
  return messages
}

/**
 * Fill `{name}` placeholders. Values are inserted as plain text (never interpreted as markup) and
 * numbers are formatted for the locale. Unknown placeholders are left as written.
 */
export function formatMessage(template: string, params: MessageParams = {}, locale?: string): string {
  let numbers: Intl.NumberFormat | undefined
  return template.replace(/\{(\w+)\}/g, (match, name: string) => {
    if (!(name in params)) return match
    const value = params[name]
    if (typeof value === 'number') {
      try {
        numbers ??= new Intl.NumberFormat(locale)
      } catch {
        numbers = new Intl.NumberFormat()
      }
      return numbers.format(value)
    }
    return value
  })
}

export function createTranslator(messages: DataTableMessages, locale?: string): Translator {
  return (key, params) => formatMessage(messages[key], params, locale)
}
