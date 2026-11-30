import type { Contact } from '../../lib/types'

export type PastedContact = Pick<Contact, 'department' | 'name' | 'role' | 'extension'>

/** 엑셀에서 복사한 표(탭 구분, 없으면 쉼표 구분): 부서 · 이름 · 직위 · 내선 */
export function parseContactPaste(text: string): { rows: PastedContact[]; errors: { line: number; text: string }[] } {
  const rows: PastedContact[] = []
  const errors: { line: number; text: string }[] = []
  const lines = text.replace(/\r\n?/g, '\n').split('\n')

  lines.forEach((raw, i) => {
    const line = raw.trim()
    if (!line) return
    const sep = raw.includes('\t') ? '\t' : ','
    const cells = raw.split(sep).map((c) => c.trim())
    while (cells.length && !cells[cells.length - 1]) cells.pop()
    if (i === 0 && cells[0] === '부서') return
    if (cells.length >= 4) {
      const [department, name, role, extension] = cells
      rows.push({ department, name, role, extension })
    } else if (cells.length === 3) {
      const [department, name, extension] = cells
      rows.push({ department, name, role: '', extension })
    } else {
      errors.push({ line: i + 1, text: line })
    }
  })

  return { rows, errors }
}

export function groupByDepartment(contacts: Contact[]): { department: string; items: Contact[] }[] {
  const groups = new Map<string, Contact[]>()
  for (const c of contacts) {
    const key = c.department.trim() || '기타'
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key)!.push(c)
  }
  return [...groups.entries()].map(([department, items]) => ({
    department,
    items: [...items].sort((a, b) => a.extension.localeCompare(b.extension, 'ko', { numeric: true })),
  }))
}

export function matchContact(c: Contact, q: string): boolean {
  const s = q.trim().toLowerCase()
  if (!s) return true
  return [c.department, c.name, c.role, c.extension, c.memo].some((v) => v.toLowerCase().includes(s))
}
