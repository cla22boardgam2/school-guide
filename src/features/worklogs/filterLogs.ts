import type { WorkLog } from '../../lib/types'

export function filterWorkLogs(logs: WorkLog[], query: string, tag: string | null): WorkLog[] {
  const q = query.trim().toLowerCase()
  return logs
    .filter((l) => !tag || l.tags.includes(tag))
    .filter(
      (l) =>
        !q || l.title.toLowerCase().includes(q) || l.memo.toLowerCase().includes(q) || l.tags.some((t) => t.toLowerCase().includes(q)),
    )
    .sort((a, b) => (a.date === b.date ? b.created_at.localeCompare(a.created_at) : b.date.localeCompare(a.date)))
}

export function allTags(logs: WorkLog[]): string[] {
  return [...new Set(logs.flatMap((l) => l.tags))].sort((a, b) => a.localeCompare(b, 'ko'))
}

/** '상담, 학부모' → ['상담','학부모'] */
export function splitTags(text: string): string[] {
  return text
    .split(/[,，\n]/)
    .map((t) => t.trim().replace(/^#/, ''))
    .filter(Boolean)
}
