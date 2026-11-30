import { useMemo, useState } from 'react'
import { useTable } from '../../lib/useTable'
import type { ApprovalLine, ApprovalStep } from '../../lib/types'
import EmptyState from '../../ui/EmptyState'
import ErrorBox from '../../ui/ErrorBox'
import Modal from '../../ui/Modal'
import StepChain from './StepChain'
import './approval.css'

type Draft = { id?: string; name: string; steps: ApprovalStep[]; memo: string }

const emptyDraft = (): Draft => ({ name: '', steps: [{ role: '', type: '결재' }], memo: '' })

export default function ApprovalPage() {
  const t = useTable<ApprovalLine>('approval_lines', { orderBy: 'sort_order', ascending: true })
  const [query, setQuery] = useState('')
  const [draft, setDraft] = useState<Draft | null>(null)

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return t.rows
    return t.rows.filter(
      (l) =>
        l.name.toLowerCase().includes(q) ||
        l.memo.toLowerCase().includes(q) ||
        l.steps.some((s) => s.role.toLowerCase().includes(q)),
    )
  }, [t.rows, query])

  async function move(index: number, dir: -1 | 1) {
    const j = index + dir
    if (j < 0 || j >= t.rows.length) return
    // 바뀐 순서대로 0,1,2… 를 다시 매긴다 (중간 번호가 비어 있어도 안전)
    const next = [...t.rows]
    ;[next[index], next[j]] = [next[j], next[index]]
    for (let k = 0; k < next.length; k++) {
      if (next[k].sort_order !== k) await t.update(next[k].id, { sort_order: k })
    }
  }

  async function save(d: Draft) {
    const steps = d.steps.map((s) => ({ ...s, role: s.role.trim() })).filter((s) => s.role)
    const v = { name: d.name.trim(), steps, memo: d.memo.trim() }
    if (d.id) {
      await t.update(d.id, v)
    } else {
      const max = t.rows.reduce((m, r) => Math.max(m, r.sort_order), -1)
      await t.add({ ...v, favorite: false, sort_order: max + 1 })
    }
    setDraft(null)
  }

  async function remove(l: ApprovalLine) {
    if (!window.confirm(`'${l.name}' 결재라인을 지울까요?`)) return
    await t.remove(l.id)
  }

  return (
    <div>
      <div className="page-head">
        <h1>📝 결재라인</h1>
        <input className="search" placeholder="검색" value={query} onChange={(e) => setQuery(e.target.value)} />
        <button type="button" className="btn primary" onClick={() => setDraft(emptyDraft())}>
          + 결재라인 추가
        </button>
      </div>

      {t.error ? (
        <ErrorBox message={t.error} onRetry={t.reload} />
      ) : t.loading ? (
        <p className="muted">불러오는 중…</p>
      ) : t.rows.length === 0 ? (
        <EmptyState text="아직 등록한 결재라인이 없어요" />
      ) : (
        <table className="table responsive">
          <thead>
            <tr>
              <th style={{ width: 36 }}></th>
              <th>결재 종류</th>
              <th>올리는 순서</th>
              <th>메모</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {shown.map((l) => {
              const index = t.rows.indexOf(l)
              return (
                <tr key={l.id}>
                  <td>
                    <button
                      type="button"
                      className="btn icon fav"
                      aria-label="즐겨찾기"
                      aria-pressed={l.favorite}
                      onClick={() => void t.update(l.id, { favorite: !l.favorite })}
                    >
                      ⭐
                    </button>
                  </td>
                  <td>
                    <strong data-testid="approval-name">{l.name}</strong>
                  </td>
                  <td>
                    <StepChain steps={l.steps} />
                  </td>
                  <td className="muted">{l.memo}</td>
                  <td>
                    <div className="row-actions">
                      <button type="button" className="btn icon" aria-label="위로" disabled={index === 0 || !!query} onClick={() => void move(index, -1)}>
                        ▲
                      </button>
                      <button
                        type="button"
                        className="btn icon"
                        aria-label="아래로"
                        disabled={index === t.rows.length - 1 || !!query}
                        onClick={() => void move(index, 1)}
                      >
                        ▼
                      </button>
                      <button type="button" className="btn small" onClick={() => setDraft({ id: l.id, name: l.name, steps: l.steps.map((s) => ({ ...s })), memo: l.memo })}>
                        수정
                      </button>
                      <button type="button" className="btn small danger" onClick={() => void remove(l)}>
                        삭제
                      </button>
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}

      {draft && <Editor draft={draft} onCancel={() => setDraft(null)} onSave={save} />}
    </div>
  )
}

function Editor({ draft, onCancel, onSave }: { draft: Draft; onCancel: () => void; onSave: (d: Draft) => Promise<void> }) {
  const [d, setD] = useState<Draft>(draft)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const setStep = (i: number, patch: Partial<ApprovalStep>) =>
    setD({ ...d, steps: d.steps.map((s, j) => (j === i ? { ...s, ...patch } : s)) })
  const moveStep = (i: number, dir: -1 | 1) => {
    const j = i + dir
    if (j < 0 || j >= d.steps.length) return
    const steps = [...d.steps]
    ;[steps[i], steps[j]] = [steps[j], steps[i]]
    setD({ ...d, steps })
  }

  async function submit() {
    setBusy(true)
    setError(null)
    try {
      await onSave(d)
    } catch (e) {
      setError(`저장하지 못했어요 (${(e as Error).message})`)
      setBusy(false)
    }
  }

  return (
    <Modal title={d.id ? '결재라인 수정' : '결재라인 추가'} onClose={onCancel}>
      <div className="form-grid">
        <label>
          이름
          <input value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} placeholder="예: 공가" autoFocus />
        </label>
        <div>
          <div className="muted" style={{ fontSize: 13, marginBottom: 4 }}>
            올리는 순서 (위에서부터)
          </div>
          <div className="form-grid" style={{ gap: 6 }}>
            {d.steps.map((s, i) => (
              <div key={i} className="step-row">
                <input aria-label={`단계 ${i + 1} 직위`} placeholder="예: 학년부장" value={s.role} onChange={(e) => setStep(i, { role: e.target.value })} />
                <select aria-label={`단계 ${i + 1} 종류`} value={s.type} onChange={(e) => setStep(i, { type: e.target.value as ApprovalStep['type'] })}>
                  <option value="결재">결재</option>
                  <option value="협조">협조</option>
                </select>
                <div className="row-actions">
                  <button type="button" className="btn icon" aria-label={`단계 ${i + 1} 위로`} onClick={() => moveStep(i, -1)}>
                    ▲
                  </button>
                  <button type="button" className="btn icon" aria-label={`단계 ${i + 1} 아래로`} onClick={() => moveStep(i, 1)}>
                    ▼
                  </button>
                  <button
                    type="button"
                    className="btn icon"
                    aria-label={`단계 ${i + 1} 삭제`}
                    onClick={() => setD({ ...d, steps: d.steps.filter((_, j) => j !== i) })}
                  >
                    ✕
                  </button>
                </div>
              </div>
            ))}
          </div>
          <button type="button" className="btn small" style={{ marginTop: 6 }} onClick={() => setD({ ...d, steps: [...d.steps, { role: '', type: '결재' }] })}>
            + 단계 추가
          </button>
        </div>
        <label>
          메모
          <input value={d.memo} onChange={(e) => setD({ ...d, memo: e.target.value })} placeholder="예: 에듀파인 복무 메뉴에서 신청" />
        </label>
        {error && <div className="error-text">{error}</div>}
        <div className="form-actions">
          <button type="button" className="btn" onClick={onCancel}>
            취소
          </button>
          <button type="button" className="btn primary" disabled={busy || !d.name.trim()} onClick={() => void submit()}>
            저장
          </button>
        </div>
      </div>
    </Modal>
  )
}
