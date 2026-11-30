import { describe, expect, it } from 'vitest'
import { searchAll, type SearchData } from '../../src/lib/search'

const base = { created_at: '', updated_at: '' }

const data: SearchData = {
  approval: [
    { ...base, id: 'ap1', name: '현장체험학습', steps: [{ role: '담임', type: '결재' }, { role: '교감', type: '결재' }], memo: '', favorite: true, sort_order: 0 },
    { ...base, id: 'ap2', name: '공가', steps: [{ role: '학년부장', type: '결재' }], memo: '', favorite: true, sort_order: 1 },
  ],
  contacts: [{ ...base, id: 'c1', department: '행정실', name: '김○○', role: '주무관', extension: '110', memo: '', favorite: false }],
  accounts: [{ ...base, id: 'ac1', site_name: '나이스', url: 'https://neis.go.kr', secret: 'U2VjcmV0Q2lwaGVy', iv: 'aXY=' }],
  supplies: [{ ...base, id: 's1', name: '체험학습용 구급가방', location: '보건실', manager: '', manager_ext: '', memo: '' }],
  worklogs: [{ ...base, id: 'w1', date: '2026-11-28', title: '계획서 기안', memo: '', tags: ['방과후', '체험'] }],
  diary: [{ ...base, id: 'd1', date: '2026-11-30', content: '체험학습 버스 예약 확인' }],
}

describe('searchAll', () => {
  it('empty query returns nothing', () => {
    expect(searchAll(data, '')).toEqual([])
    expect(searchAll(data, '   ')).toEqual([])
  })

  it('finds approval with chain as detail', () => {
    const hits = searchAll(data, '체험')
    expect(hits[0]).toEqual({ kind: 'approval', id: 'ap1', title: '현장체험학습', detail: '담임 → 교감', path: '/approval' })
  })

  it('orders kinds approval → contact → account → supply → worklog → diary', () => {
    expect(searchAll(data, '체험').map((h) => h.kind)).toEqual(['approval', 'supply', 'worklog', 'diary'])
  })

  it('finds contact by name and by extension', () => {
    expect(searchAll(data, '김').map((h) => h.id)).toEqual(['c1'])
    expect(searchAll(data, '110')[0]).toMatchObject({ kind: 'contact', title: '김○○', path: '/contacts' })
  })

  it('finds approval by role', () => {
    expect(searchAll(data, '학년부장').map((h) => h.id)).toEqual(['ap2'])
  })

  it('account matches site name, never ciphertext', () => {
    expect(searchAll(data, '나이스').map((h) => h.id)).toEqual(['ac1'])
    expect(searchAll(data, 'U2VjcmV0')).toEqual([])
  })

  it('worklog by tag', () => {
    expect(searchAll(data, '방과후').map((h) => h.id)).toEqual(['w1'])
  })

  it('case insensitive latin', () => {
    expect(searchAll(data, 'NEIS')).toEqual(searchAll(data, 'neis'))
    expect(searchAll(data, 'NEIS')).toHaveLength(1)
  })
})
