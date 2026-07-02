export function getCellValue(row: object, key: string): unknown {
  return key.split('.').reduce<unknown>((value, segment) => {
    if (value === null || typeof value !== 'object') return undefined
    const record = value as Record<string, unknown>
    const snakeCaseSegment = segment.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase()

    return segment in record ? record[segment] : record[snakeCaseSegment]
  }, row)
}

export function displayValue(value: unknown): string {
  if (value === null || value === undefined || value === '') return ''
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return String(value)
  }
  return JSON.stringify(value) ?? String(value)
}
