import { describe, expect, it } from 'vitest'
import { formatKoreanDate, toLocalDateString, todayLocal } from '../../src/lib/date'

describe('date utils', () => {
  it('uses local date not UTC', () => {
    // 2026-11-29 16:30 UTC == 2026-11-30 01:30 KST
    expect(toLocalDateString(new Date('2026-11-29T16:30:00Z'))).toBe('2026-11-30')
  })

  it('pads month and day', () => {
    expect(toLocalDateString(new Date(2026, 0, 5))).toBe('2026-01-05')
  })

  it('todayLocal matches local date', () => {
    expect(todayLocal()).toBe(toLocalDateString(new Date()))
  })

  it('formatKoreanDate', () => {
    expect(formatKoreanDate('2026-11-30')).toBe('11/30 (월)')
    expect(formatKoreanDate('2026-02-01')).toBe('2/1 (일)')
  })
})
