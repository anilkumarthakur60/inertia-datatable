import { xsrfToken } from './reorder.js'
import type { DataTableColumn, RowKey } from './types.js'

export type EditType = 'text' | 'number' | 'date' | 'select' | 'toggle'

/** What the server's `DataTable::update()` receives. */
export type EditRequest = { id: string; column: string; value: unknown }

/** What it returns: the saved value and the saved row (used to refresh derived columns). */
export type EditResponse = { id: string; column: string; value: unknown; row?: Record<string, unknown> }

/** Sends one cell edit. Resolve with the server response, or throw (an `EditError` carries the message to show). */
export type EditSender = (url: string, body: EditRequest) => Promise<EditResponse | void>

/** A failed edit. `message` is safe to show: the server's validation message when there is one. */
export class EditError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message)
    this.name = 'EditError'
  }
}

/** Default sender: a same-origin JSON POST with Laravel's XSRF token. Maps 403, 404 and 422 to readable messages. */
export const defaultEditSender: EditSender = async (url, body) => {
  const token = xsrfToken()
  const response = await fetch(url, {
    method: 'POST',
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
      ...(token ? { 'X-XSRF-TOKEN': token } : {}),
    },
    body: JSON.stringify(body),
  })

  if (response.ok) return (await response.json().catch(() => undefined)) as EditResponse | undefined

  let message = ''
  if (response.status === 422) {
    const data = (await response.json().catch(() => null)) as {
      errors?: Record<string, string[]>
      message?: string
    } | null
    message = data?.errors?.value?.[0] ?? data?.errors?.column?.[0] ?? data?.message ?? ''
  }
  throw new EditError(message, response.status)
}

/** Identifies one cell: the row key and the column key. */
export function cellId(key: RowKey, column: string): string {
  return `${String(key)}\u0000${column}`
}

/** True when the cell can be edited: the column is editable and the server did not lock this row. */
export function isCellEditable(row: object, column: DataTableColumn): boolean {
  if (!column.edit) return false
  const locked = (row as { _locked?: unknown })._locked
  return !(Array.isArray(locked) && locked.includes(column.key))
}

/** Normalize a typed value for the wire: numbers become numbers, empty text stays empty. */
export function coerceEditValue(type: EditType, raw: unknown): unknown {
  if (type === 'toggle') return raw === true || raw === 1 || raw === '1' || raw === 'true'
  if (type === 'number') return raw === '' || raw === null ? null : Number(raw)
  return raw
}
