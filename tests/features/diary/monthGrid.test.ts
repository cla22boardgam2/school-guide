import { describe, expect, it } from 'vitest'
import { buildMonthGrid } from '../../../src/features/diary/monthGrid'

describe('buildMonthGrid', () => {
  it('nov 2026', () => {
    const g = buildMonthGrid(2026, 11)
    expect(g).toHaveLength(5)
    expect(g[0][0]).toBe('2026-11-01') // 일요일
    expect(g[4][1]).toBe('2026-11-30') // 다섯째 주 월요일
    expect(g[4].slice(2)).toEqual([null, null, null, null, null])
    expect(g.every((w) => w.length === 7)).toBe(true)
  })

  it('feb 2026 fits in four weeks', () => {
    const g = buildMonthGrid(2026, 2)
    expect(g).toHaveLength(4)
    expect(g[0][0]).toBe('2026-02-01')
    expect(g[3][6]).toBe('2026-02-28')
  })

  it('leading blanks', () => {
    const g = buildMonthGrid(2026, 12) // 2026-12-01 은 화요일
    expect(g[0].slice(0, 3)).toEqual([null, null, '2026-12-01'])
  })
})
