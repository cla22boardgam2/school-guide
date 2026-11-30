import { describe, expect, it } from 'vitest'
import { groupByDepartment, parseContactPaste } from '../../../src/features/contacts/parsePaste'
import type { Contact } from '../../../src/lib/types'

describe('parseContactPaste', () => {
  it('parses tab rows', () => {
    const r = parseContactPaste('교무실\t박○○\t교감\t100\n3학년\t최○○\t3-1 담임\t231')
    expect(r.errors).toEqual([])
    expect(r.rows).toEqual([
      { department: '교무실', name: '박○○', role: '교감', extension: '100' },
      { department: '3학년', name: '최○○', role: '3-1 담임', extension: '231' },
    ])
  })

  it('handles CRLF, blank lines and spaces', () => {
    const r = parseContactPaste(' 교무실 \t 박○○ \t교감\t 100 \r\n\r\n행정실\t김○○\t주무관\t110\r\n')
    expect(r.rows).toEqual([
      { department: '교무실', name: '박○○', role: '교감', extension: '100' },
      { department: '행정실', name: '김○○', role: '주무관', extension: '110' },
    ])
    expect(r.errors).toEqual([])
  })

  it('skips header', () => {
    const r = parseContactPaste('부서\t이름\t직위\t내선\n교무실\t박○○\t교감\t100')
    expect(r.rows).toHaveLength(1)
    expect(r.errors).toEqual([])
  })

  it('reports bad lines with original line number', () => {
    const r = parseContactPaste('교무실\t박○○\t교감\t100\n이상한줄\n행정실\t김○○\t주무관\t110')
    expect(r.rows).toHaveLength(2)
    expect(r.errors).toEqual([{ line: 2, text: '이상한줄' }])
  })

  it('role optional with three columns', () => {
    const r = parseContactPaste('보건실\t이○○\t105')
    expect(r.rows).toEqual([{ department: '보건실', name: '이○○', role: '', extension: '105' }])
  })

  it('blank extension in a 4-column row is an error, not a shifted row', () => {
    const r = parseContactPaste('교무실\t박○○\t교감\t\n행정실\t김○○\t주무관\t110')
    expect(r.rows).toEqual([{ department: '행정실', name: '김○○', role: '주무관', extension: '110' }])
    expect(r.errors.map((e) => e.line)).toEqual([1])
  })

  it('skips a header that comes after a title row', () => {
    const r = parseContactPaste('2026 교직원 내선표\n부서명\t성명\t직위\t내선번호\n교무실\t박○○\t교감\t100')
    expect(r.rows).toEqual([{ department: '교무실', name: '박○○', role: '교감', extension: '100' }])
    expect(r.errors.map((e) => e.line)).toEqual([1])
  })

  it('ignores extra empty trailing columns', () => {
    const r = parseContactPaste('교무실\t박○○\t교감\t100\t\t')
    expect(r.rows).toEqual([{ department: '교무실', name: '박○○', role: '교감', extension: '100' }])
  })

  it('accepts comma separated text as fallback', () => {
    const r = parseContactPaste('교무실, 박○○, 교감, 100')
    expect(r.rows).toEqual([{ department: '교무실', name: '박○○', role: '교감', extension: '100' }])
  })
})

describe('groupByDepartment', () => {
  const c = (department: string, extension: string, name = 'x'): Contact => ({
    id: department + extension,
    created_at: '',
    updated_at: '',
    department,
    extension,
    name,
    role: '',
    memo: '',
    favorite: false,
  })

  it('keeps first-seen department order and sorts by extension', () => {
    const g = groupByDepartment([c('교무실', '102'), c('3학년', '231'), c('교무실', '100'), c('', '999')])
    expect(g.map((x) => x.department)).toEqual(['교무실', '3학년', '기타'])
    expect(g[0].items.map((i) => i.extension)).toEqual(['100', '102'])
  })
})
