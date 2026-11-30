/** 'neis.go.kr' → 'https://neis.go.kr'. http(s) 가 아닌 주소(javascript: 등)는 버린다. */
export function normalizeUrl(input: string): string {
  const s = input.trim()
  if (!s) return ''
  if (/^https?:\/\//i.test(s)) return s
  if (/^[a-z][a-z0-9+.-]*:/i.test(s) && !/^[^:]+:\d/.test(s)) return ''
  return 'https://' + s
}
