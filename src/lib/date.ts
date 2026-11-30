const pad = (n: number) => String(n).padStart(2, '0')

/** 로컬(한국) 시간 기준 YYYY-MM-DD. toISOString()은 UTC라 쓰지 않는다. */
export function toLocalDateString(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function todayLocal(): string {
  return toLocalDateString(new Date())
}

/** 'YYYY-MM-DD' → 로컬 자정 Date */
export function parseLocalDate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토']

/** '2026-11-30' → '11/30 (월)' */
export function formatKoreanDate(s: string): string {
  const d = parseLocalDate(s)
  return `${d.getMonth() + 1}/${d.getDate()} (${WEEKDAYS[d.getDay()]})`
}
