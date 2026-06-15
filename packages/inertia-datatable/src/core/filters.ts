import type { FilterValue } from './types.js'

/** Add or remove one value of a multi-select filter. Returns null when nothing is left (clears the filter). */
export function toggleMultiValue(current: FilterValue | undefined, value: string): string[] | null {
  const list = Array.isArray(current)
    ? current
    : typeof current === 'string' && current !== ''
      ? [current]
      : []
  const next = list.includes(value) ? list.filter((item) => item !== value) : [...list, value]
  return next.length > 0 ? next : null
}

/** Change one bound of a date-range filter. Returns null when both bounds are empty. */
export function updateRangeBound(
  current: FilterValue | undefined,
  bound: 'from' | 'to',
  value: string,
): { from?: string; to?: string } | null {
  const range = current && typeof current === 'object' && !Array.isArray(current) ? { ...current } : {}
  if (value === '') delete range[bound]
  else range[bound] = value
  return range.from || range.to ? range : null
}

/** The bounds of a date-range filter value. */
export function rangeOf(value: FilterValue | undefined): { from: string; to: string } {
  const range = value && typeof value === 'object' && !Array.isArray(value) ? value : {}
  return { from: range.from ?? '', to: range.to ?? '' }
}

/** The selected values of a multi-select filter value. */
export function listOf(value: FilterValue | undefined): string[] {
  return Array.isArray(value) ? value : typeof value === 'string' && value !== '' ? [value] : []
}
