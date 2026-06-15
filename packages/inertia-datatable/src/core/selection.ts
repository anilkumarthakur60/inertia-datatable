import type { RowKey } from './types.js'

export type PageSelection = 'none' | 'some' | 'all'

/** Add or remove one key. Returns a new array. */
export function toggleKey(selected: readonly RowKey[], key: RowKey): RowKey[] {
  return selected.includes(key) ? selected.filter((item) => item !== key) : [...selected, key]
}

/** Select every key of the current page, keeping other selected keys. */
export function addKeys(selected: readonly RowKey[], keys: readonly RowKey[]): RowKey[] {
  const next = [...selected]
  for (const key of keys) if (!next.includes(key)) next.push(key)
  return next
}

export function removeKeys(selected: readonly RowKey[], keys: readonly RowKey[]): RowKey[] {
  return selected.filter((item) => !keys.includes(item))
}

/** Whether none, some or all of the page's keys are selected (drives a header checkbox). */
export function pageSelection(selected: readonly RowKey[], pageKeys: readonly RowKey[]): PageSelection {
  if (pageKeys.length === 0) return 'none'
  const count = pageKeys.filter((key) => selected.includes(key)).length
  return count === 0 ? 'none' : count === pageKeys.length ? 'all' : 'some'
}
