import { describe, expect, it } from 'vitest'
import { formatSteps } from '../../../src/features/approval/formatSteps'
import { SEED_APPROVAL_LINES } from '../../../src/lib/seed'

describe('formatSteps', () => {
  it('plain chain', () => {
    expect(formatSteps(SEED_APPROVAL_LINES[0].steps)).toBe('학년부장 → 교감 → 교장')
  })

  it('marks cooperation', () => {
    expect(formatSteps(SEED_APPROVAL_LINES[3].steps)).toBe('[협조] 행정실장 → 학년부장 → 교감')
  })

  it('empty', () => {
    expect(formatSteps([])).toBe('')
  })

  it('skips blank roles', () => {
    expect(formatSteps([{ role: '교감', type: '결재' }, { role: '  ', type: '결재' }])).toBe('교감')
  })
})
