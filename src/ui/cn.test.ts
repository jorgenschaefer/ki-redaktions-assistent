import { describe, expect, it } from 'vitest'
import { cn } from './cn'

describe('cn', () => {
  it('lässt nicht gesetzte Klassennamen weg', () => {
    expect(cn('rounded-card', undefined, false, null, 'border-rule')).toBe(
      'rounded-card border-rule',
    )
  })
})
