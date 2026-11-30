import { describe, expect, it } from 'vitest'
import { normalizeUrl } from '../../src/lib/url'

describe('normalizeUrl', () => {
  it('adds https when no scheme', () => expect(normalizeUrl('neis.go.kr')).toBe('https://neis.go.kr'))
  it('keeps http(s)', () => {
    expect(normalizeUrl('http://a.kr')).toBe('http://a.kr')
    expect(normalizeUrl('https://a.kr/x')).toBe('https://a.kr/x')
  })
  it('empty stays empty', () => expect(normalizeUrl('  ')).toBe(''))
  it('drops non-web schemes', () => expect(normalizeUrl('javascript:alert(1)')).toBe(''))
})
