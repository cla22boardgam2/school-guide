import { formatSteps } from '../features/approval/formatSteps'
import { formatKoreanDate } from './date'
import type { Account, ApprovalLine, Contact, DiaryEntry, Supply, WorkLog } from './types'

export type SearchKind = 'approval' | 'contact' | 'account' | 'supply' | 'worklog' | 'diary'

export type SearchHit = { kind: SearchKind; id: string; title: string; detail: string; path: string }

export type SearchData = {
  approval: ApprovalLine[]
  contacts: Contact[]
  accounts: Account[]
  supplies: Supply[]
  worklogs: WorkLog[]
  diary: DiaryEntry[]
}

const has = (q: string, ...vals: (string | undefined)[]) => vals.some((v) => v?.toLowerCase().includes(q))

function snippet(text: string, q: string, len = 40): string {
  const i = text.toLowerCase().indexOf(q)
  const start = Math.max(0, i - 10)
  const s = text.slice(start, start + len).replace(/\s+/g, ' ')
  return (start > 0 ? '…' : '') + s + (start + len < text.length ? '…' : '')
}

export function searchAll(data: SearchData, query: string): SearchHit[] {
  const q = query.trim().toLowerCase()
  if (!q) return []
  const hits: SearchHit[] = []

  for (const l of data.approval)
    if (has(q, l.name, l.memo, ...l.steps.map((s) => s.role)))
      hits.push({ kind: 'approval', id: l.id, title: l.name, detail: formatSteps(l.steps), path: '/approval' })

  for (const c of data.contacts)
    if (has(q, c.name, c.department, c.role, c.extension, c.memo))
      hits.push({
        kind: 'contact',
        id: c.id,
        title: c.name || c.department,
        detail: [c.department, c.role, c.extension].filter(Boolean).join(' · '),
        path: '/contacts',
      })

  // 사이트 계정은 이름·주소만 검색한다 (암호문은 절대 검색하지 않음)
  for (const a of data.accounts)
    if (has(q, a.site_name, a.url)) hits.push({ kind: 'account', id: a.id, title: a.site_name, detail: a.url, path: '/accounts' })

  for (const s of data.supplies)
    if (has(q, s.name, s.location, s.manager, s.memo))
      hits.push({
        kind: 'supply',
        id: s.id,
        title: s.name,
        detail: [s.location, s.manager && `${s.manager}${s.manager_ext ? ` (${s.manager_ext})` : ''}`].filter(Boolean).join(' · '),
        path: '/supplies',
      })

  for (const w of [...data.worklogs].sort((a, b) => b.date.localeCompare(a.date)))
    if (has(q, w.title, w.memo, ...w.tags))
      hits.push({ kind: 'worklog', id: w.id, title: w.title, detail: formatKoreanDate(w.date), path: '/worklogs' })

  for (const d of [...data.diary].sort((a, b) => b.date.localeCompare(a.date)))
    if (has(q, d.content)) hits.push({ kind: 'diary', id: d.id, title: formatKoreanDate(d.date), detail: snippet(d.content, q), path: '/diary' })

  return hits
}
