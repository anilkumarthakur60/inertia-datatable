import { describe, expect, it } from 'vitest'
import { displayValue, getCellValue } from './cell.js'

describe('getCellValue', () => {
  it('resolves nested keys and snake_case fallbacks', () => {
    expect(getCellValue({ team: { name: 'Clinic' } }, 'team.name')).toBe('Clinic')
    expect(getCellValue({ created_at: 'x' }, 'createdAt')).toBe('x')
  })

  it('returns undefined for missing paths', () => {
    expect(getCellValue({ a: 1 }, 'a.b.c')).toBeUndefined()
  })
})

describe('displayValue', () => {
  it('renders empty values as an empty string and objects as JSON', () => {
    expect(displayValue(null)).toBe('')
    expect(displayValue(false)).toBe('false')
    expect(displayValue({ a: 1 })).toBe('{"a":1}')
  })
})
