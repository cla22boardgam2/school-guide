import { useMemo, useState } from 'react'
import { useTable } from '../../lib/useTable'
import type { Supply } from '../../lib/types'
import EmptyState from '../../ui/EmptyState'
import ErrorBox from '../../ui/ErrorBox'
import Modal from '../../ui/Modal'

type Draft = Pick<Supply, 'name' | 'location' | 'manager' | 'manager_ext' | 'memo'> & { id?: string }
const emptyDraft = (): Draft => ({ name: '', location: '', manager: '', manager_ext: '', memo: '' })

export default function SuppliesPage() {
  const t = useTable<Supply>('supplies', { orderBy: 'name', ascending: true })
  const [query, setQuery] = useState('')
  const [draft, setDraft] = useState<Draft | null>(null)

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return t.rows
    return t.rows.filter((s) => [s.name, s.location, s.manager, s.memo].some((v) => v.toLowerCase().includes(q)))
  }, [t.rows, query])

  async function remove(s: Supply) {
    if (!window.confirm(`'${s.name}' 을(를) 지울까요?`)) return
    await t.remove(s.id)
  }

  return (
    <div>
      <div className="page-head">
        <h1>📦 비품</h1>
        <input className="search" placeholder="물품·위치 검색" value={query} onChange={(e) => setQuery(e.target.value)} />
        <button type="button" className="btn primary" onClick={() => setDraft(emptyDraft())}>
          + 비품 추가
        </button>
      </div>

      {t.error ? (
        <ErrorBox message={t.error} onRetry={t.reload} />
      ) : t.loading ? (
        <p className="muted">불러오는 중…</p>
      ) : t.rows.length === 0 ? (
        <EmptyState text="아직 등록한 비품이 없어요" />
      ) : (
        <table className="table responsive">
          <thead>
            <tr>
              <th>물품</th>
              <th>있는 곳</th>
              <th>담당</th>
              <th>메모</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((s) => (
              <tr key={s.id}>
                <td>
                  <strong>{s.name}</strong>
                </td>
                <td>{s.location}</td>
                <td>
                  {s.manager}
                  {s.manager_ext && (
                    <>
                      {' '}
                      (<a href={`tel:${s.manager_ext}`}>{s.manager_ext}</a>)
                    </>
                  )}
                </td>
                <td className="muted">{s.memo}</td>
                <td>
                  <div style={{ display: 'flex', gap: 4, justifyContent: 'flex-end' }}>
                    <button type="button" className="btn small" onClick={() => setDraft({ ...s })}>
                      수정
                    </button>
                    <button type="button" className="btn small danger" onClick={() => void remove(s)}>
                      삭제
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {draft && (
        <SupplyEditor
          draft={draft}
          onCancel={() => setDraft(null)}
          onSave={async (d) => {
            const v = {
              name: d.name.trim(),
              location: d.location.trim(),
              manager: d.manager.trim(),
              manager_ext: d.manager_ext.trim(),
              memo: d.memo.trim(),
            }
            if (d.id) await t.update(d.id, v)
            else await t.add(v)
            setDraft(null)
          }}
        />
      )}
    </div>
  )
}

function SupplyEditor({ draft, onCancel, onSave }: { draft: Draft; onCancel: () => void; onSave: (d: Draft) => Promise<void> }) {
  const [d, setD] = useState(draft)
  const [error, setError] = useState<string | null>(null)
  const field = (key: keyof Omit<Draft, 'id'>, label: string, placeholder = '') => (
    <label>
      {label}
      <input value={d[key]} placeholder={placeholder} onChange={(e) => setD({ ...d, [key]: e.target.value })} />
    </label>
  )
  return (
    <Modal title={d.id ? '비품 수정' : '비품 추가'} onClose={onCancel}>
      <div className="form-grid">
        {field('name', '물품 이름', '예: 실물화상기')}
        {field('location', '있는 곳', '예: 교무실 캐비닛 2번')}
        {field('manager', '담당자', '예: 정보부 이○○')}
        {field('manager_ext', '담당 내선', '예: 120')}
        {field('memo', '메모')}
        {error && <div className="error-text">{error}</div>}
        <div className="form-actions">
          <button type="button" className="btn" onClick={onCancel}>
            취소
          </button>
          <button
            type="button"
            className="btn primary"
            disabled={!d.name.trim()}
            onClick={() => onSave(d).catch((e: Error) => setError(`저장하지 못했어요 (${e.message})`))}
          >
            저장
          </button>
        </div>
      </div>
    </Modal>
  )
}
