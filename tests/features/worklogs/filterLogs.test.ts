import { describe, expect, it } from 'vitest'
import { allTags, filterWorkLogs } from '../../../src/features/worklogs/filterLogs'
import type { WorkLog } from '../../../src/lib/types'

const log = (id: string, date: string, title: string, tags: string[] = [], memo = ''): WorkLog => ({
  id,
  created_at: '',
  updated_at: '',
  date,
  title,
  memo,
  tags,
})

const logs = [
  log('a', '2026-11-27', '방과후 출석부 제출', ['방과후']),
  log('b', '2026-11-28', '현장체험학습 계획서 기안', ['체험학습']),
  log('c', '2026-10-02', '가을 체험 사전답사', ['체험학습', '방과후'], '버스 2대'),
]

describe('filterWorkLogs', () => {
  it('no filter returns newest first', () => {
    expect(filterWorkLogs(logs, '', null).map((l) => l.id)).toEqual(['b', 'a', 'c'])
  })

  it('query is trimmed and matches title', () => {
    expect(filterWorkLogs(logs, ' 체험 ', null).map((l) => l.id)).toEqual(['b', 'c'])
  })

  it('query matches memo and tags', () => {
    expect(filterWorkLogs(logs, '버스', null).map((l) => l.id)).toEqual(['c'])
    expect(filterWorkLogs(logs, '방과후', null).map((l) => l.id)).toEqual(['a', 'c'])
  })

  it('tag filter', () => {
    expect(filterWorkLogs(logs, '', '방과후').map((l) => l.id)).toEqual(['a', 'c'])
  })

  it('query and tag intersect', () => {
    expect(filterWorkLogs(logs, '답사', '방과후').map((l) => l.id)).toEqual(['c'])
  })
})

describe('allTags', () => {
  it('unique and sorted', () => {
    expect(allTags(logs)).toEqual(['방과후', '체험학습'])
  })
})
