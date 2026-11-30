import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SEED_APPROVAL_LINES, seedIfNeeded } from '../../src/lib/seed'
import { fake } from '../helpers/mockSupabase'

vi.mock('../../src/lib/supabase', () => import('../helpers/mockSupabase'))

beforeEach(() => fake.reset())

describe('seed', () => {
  it('has the five approval lines from the spec', () => {
    expect(SEED_APPROVAL_LINES.map((l) => l.name)).toEqual(['공가', '41조', '조퇴', '학급 운영물품', '초과근무'])
    expect(SEED_APPROVAL_LINES[0].steps).toEqual([
      { role: '학년부장', type: '결재' },
      { role: '교감', type: '결재' },
      { role: '교장', type: '결재' },
    ])
    expect(SEED_APPROVAL_LINES[1].steps.map((s) => s.role)).toEqual(['교무부장', '교감', '교장'])
    expect(SEED_APPROVAL_LINES[2].steps.map((s) => s.role)).toEqual(['학년부장', '교감'])
    expect(SEED_APPROVAL_LINES[3].steps).toEqual([
      { role: '행정실장', type: '협조' },
      { role: '학년부장', type: '결재' },
      { role: '교감', type: '결재' },
    ])
    expect(SEED_APPROVAL_LINES[4].steps.map((s) => s.role)).toEqual(['교감', '교장'])
    expect(SEED_APPROVAL_LINES.every((l) => l.favorite)).toBe(true)
    expect(SEED_APPROVAL_LINES.map((l) => l.sort_order)).toEqual([0, 1, 2, 3, 4])
  })

  it('seeds once when no settings row', async () => {
    await seedIfNeeded('u1')
    expect(fake.rows('approval_lines')).toHaveLength(5)
    expect(fake.rows('user_settings')[0]).toMatchObject({ user_id: 'u1', seeded: true })
    await seedIfNeeded('u1')
    expect(fake.rows('approval_lines')).toHaveLength(5)
  })

  it('skips when already seeded', async () => {
    fake.seed('user_settings', [{ user_id: 'u1', seeded: true, vault_salt: 's' }])
    await seedIfNeeded('u1')
    expect(fake.rows('approval_lines')).toHaveLength(0)
  })

  it('keeps vault fields when marking seeded', async () => {
    fake.seed('user_settings', [{ user_id: 'u1', seeded: false, vault_salt: 'salt1' }])
    await seedIfNeeded('u1')
    expect(fake.rows('user_settings')[0]).toMatchObject({ seeded: true, vault_salt: 'salt1' })
  })
})
