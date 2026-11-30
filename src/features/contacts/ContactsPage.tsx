import { useMemo, useState } from 'react'
import { useTable } from '../../lib/useTable'
import type { Contact } from '../../lib/types'
import EmptyState from '../../ui/EmptyState'
import ErrorBox from '../../ui/ErrorBox'
import Modal from '../../ui/Modal'
import { groupByDepartment, matchContact, parseContactPaste } from './parsePaste'

type Draft = Pick<Contact, 'department' | 'name' | 'role' | 'extension' | 'memo'> & { id?: string }
const emptyDraft = (): Draft => ({ department: '', name: '', role: '', extension: '', memo: '' })


export default function ContactsPage() {
  const t = useTable<Contact>('contacts', { orderBy: 'created_at', ascending: true })
  const [query, setQuery] = useState('')
  const [draft, setDraft] = useState<Draft | null>(null)
  const [pasting, setPasting] = useState(false)

  const groups = useMemo(() => groupByDepartment(t.rows.filter((c) => matchContact(c, query))), [t.rows, query])

  async function remove(c: Contact) {
    if (!window.confirm(`${c.name || c.department} (${c.extension}) 을(를) 지울까요?`)) return
    await t.remove(c.id)
  }

  return (
    <div>
      <div className="page-head">
        <h1>📞 내선번호</h1>
        <input className="search" placeholder="이름·부서·담당 검색" value={query} onChange={(e) => setQuery(e.target.value)} />
        <button type="button" className="btn" onClick={() => setPasting(true)}>
          엑셀에서 붙여넣기
        </button>
        <button type="button" className="btn primary" onClick={() => setDraft(emptyDraft())}>
          + 추가
        </button>
      </div>

      {t.error ? (
        <ErrorBox message={t.error} onRetry={t.reload} />
      ) : t.loading ? (
        <p className="muted">불러오는 중…</p>
      ) : t.rows.length === 0 ? (
        <EmptyState text="아직 등록한 내선번호가 없어요. 엑셀에서 붙여넣기로 한꺼번에 넣을 수 있어요." />
      ) : groups.length === 0 ? (
        <EmptyState text="찾는 사람이 없어요" />
      ) : (
        groups.map((g) => (
          <section key={g.department} style={{ marginBottom: 18 }}>
            <h2>{g.department}</h2>
            <table className="table responsive compact">
              <tbody>
                {g.items.map((c) => (
                  <tr key={c.id}>
                    <td style={{ width: 36 }}>
                      <button
                        type="button"
                        className="btn icon"
                        style={{ opacity: c.favorite ? 1 : 0.35 }}
                        aria-label="즐겨찾기"
                        aria-pressed={c.favorite}
                        onClick={() => void t.update(c.id, { favorite: !c.favorite })}
                      >
                        ⭐
                      </button>
                    </td>
                    <td>
                      <strong data-testid="contact-name">{c.name}</strong>
                    </td>
                    <td className="muted grow">{c.role}</td>
                    <td>
                      <a href={`tel:${c.extension}`} style={{ fontWeight: 700, fontSize: 15 }}>
                        {c.extension}
                      </a>
                    </td>
                    <td className="muted">{c.memo}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 4, justifyContent: 'flex-end' }}>
                        <button type="button" className="btn small" onClick={() => setDraft({ ...c })}>
                          수정
                        </button>
                        <button type="button" className="btn small danger" onClick={() => void remove(c)}>
                          삭제
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        ))
      )}

      {draft && (
        <ContactEditor
          draft={draft}
          onCancel={() => setDraft(null)}
          onSave={async (d) => {
            const { id, ...v } = d
            const clean = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, String(x).trim()])) as typeof v
            if (id) await t.update(id, clean)
            else await t.add({ ...clean, favorite: false })
            setDraft(null)
          }}
        />
      )}
      {pasting && (
        <PasteImport
          onCancel={() => setPasting(false)}
          onImport={async (rows) => {
            await t.addMany(rows.map((r) => ({ ...r, memo: '', favorite: false })))
            setPasting(false)
          }}
        />
      )}
    </div>
  )
}

function ContactEditor({ draft, onCancel, onSave }: { draft: Draft; onCancel: () => void; onSave: (d: Draft) => Promise<void> }) {
  const [d, setD] = useState(draft)
  const [error, setError] = useState<string | null>(null)
  const field = (key: keyof Draft, label: string, placeholder = '') => (
    <label>
      {label}
      <input value={(d[key] as string) ?? ''} placeholder={placeholder} onChange={(e) => setD({ ...d, [key]: e.target.value })} />
    </label>
  )
  return (
    <Modal title={d.id ? '내선번호 수정' : '내선번호 추가'} onClose={onCancel}>
      <div className="form-grid">
        {field('department', '부서', '예: 교무실, 3학년')}
        {field('name', '이름')}
        {field('role', '직위·담당', '예: 교감, 3-1 담임')}
        {field('extension', '내선번호', '예: 101')}
        {field('memo', '메모')}
        {error && <div className="error-text">{error}</div>}
        <div className="form-actions">
          <button type="button" className="btn" onClick={onCancel}>
            취소
          </button>
          <button
            type="button"
            className="btn primary"
            disabled={!d.extension.trim() || !(d.name.trim() || d.department.trim())}
            onClick={() => onSave(d).catch((e: Error) => setError(`저장하지 못했어요 (${e.message})`))}
          >
            저장
          </button>
        </div>
      </div>
    </Modal>
  )
}

function PasteImport({
  onCancel,
  onImport,
}: {
  onCancel: () => void
  onImport: (rows: ReturnType<typeof parseContactPaste>['rows']) => Promise<void>
}) {
  const [text, setText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const parsed = useMemo(() => parseContactPaste(text), [text])

  return (
    <Modal title="엑셀에서 붙여넣기" onClose={onCancel}>
      <div className="form-grid">
        <div className="muted" style={{ fontSize: 13 }}>
          엑셀에서 <b>부서 · 이름 · 직위 · 내선</b> 순서의 칸을 복사해서 아래에 붙여넣으세요. 한 줄에 한 명이에요. 지금 목록은 그대로 두고 새로 추가만 해요.
        </div>
        <label>
          엑셀에서 복사한 표
          <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder={'교무실\t박○○\t교감\t100'} />
        </label>
        {text.trim() && (
          <div>
            <div style={{ fontWeight: 700 }}>{parsed.rows.length}명 추가 예정</div>
            {parsed.rows.length > 0 && (
              <div className="muted" style={{ fontSize: 12, maxHeight: 140, overflow: 'auto' }}>
                {parsed.rows.slice(0, 50).map((r, i) => (
                  <div key={i}>
                    {r.department} · {r.name} · {r.role} · {r.extension}
                  </div>
                ))}
              </div>
            )}
            {parsed.errors.map((e) => (
              <div key={e.line} className="error-text">
                {e.line}번째 줄은 칸이 모자라서 건너뛰어요: {e.text}
              </div>
            ))}
          </div>
        )}
        {error && <div className="error-text">{error}</div>}
        <div className="form-actions">
          <button type="button" className="btn" onClick={onCancel}>
            취소
          </button>
          <button
            type="button"
            className="btn primary"
            disabled={busy || parsed.rows.length === 0}
            onClick={() => {
              setBusy(true)
              onImport(parsed.rows).catch((e: Error) => {
                setError(`등록하지 못했어요 (${e.message})`)
                setBusy(false)
              })
            }}
          >
            {parsed.rows.length}명 등록
          </button>
        </div>
      </div>
    </Modal>
  )
}
