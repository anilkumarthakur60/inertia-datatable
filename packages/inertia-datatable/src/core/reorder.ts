import type { RowKey } from './types.js'

export type MovePosition = 'before' | 'after'

/** What the server's `DataTable::reorder()` receives. Ids are strings so uuid and numeric keys behave alike. */
export type ReorderRequest = { id: string; target: string; position: MovePosition }

/** Sends a row move to the server. Reject (or throw) to report failure; the table then restores the old order. */
export type ReorderSender = (url: string, body: ReorderRequest) => Promise<void>

/**
 * Move `key` next to `targetKey`. Returns the list unchanged when either is missing or they are the same,
 * so callers can compare by identity.
 */
export function moveRelative<T>(
  list: readonly T[],
  keyOf: (item: T) => RowKey | undefined,
  key: RowKey,
  targetKey: RowKey,
  position: MovePosition,
): T[] {
  if (key === targetKey) return [...list]
  const from = list.findIndex((item) => keyOf(item) === key)
  if (from === -1 || !list.some((item) => keyOf(item) === targetKey)) return [...list]

  const next = [...list]
  const [item] = next.splice(from, 1)
  const at = next.findIndex((candidate) => keyOf(candidate) === targetKey)
  next.splice(at + (position === 'after' ? 1 : 0), 0, item as T)
  return next
}

/** Read Laravel's `XSRF-TOKEN` cookie (the value is URL-encoded). */
export function xsrfToken(): string | null {
  if (typeof document === 'undefined') return null
  const match = /(?:^|;\s*)XSRF-TOKEN=([^;]*)/.exec(document.cookie)
  if (!match?.[1]) return null
  try {
    return decodeURIComponent(match[1])
  } catch {
    return null
  }
}

/**
 * Default sender: a same-origin JSON POST carrying Laravel's XSRF token, which is what an Inertia app
 * already has. Pass your own `sendReorder` for token-based APIs or other transports.
 */
export const defaultReorderSender: ReorderSender = async (url, body) => {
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

  if (!response.ok) throw new Error(`Reorder failed with status ${response.status}`)
}
