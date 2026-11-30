import { useEffect, useMemo, useState } from 'react'
import { formatKoreanDate, parseLocalDate, todayLocal } from '../../lib/date'
import { useTable } from '../../lib/useTable'
import type { DiaryEntry } from '../../lib/types'
import ErrorBox from '../../ui/ErrorBox'
import { buildMonthGrid } from './monthGrid'
import './diary.css'

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토']

export default function DiaryPage() {
  const t = useTable<DiaryEntry>('diary', { orderBy: 'date', ascending: true })
  const today = todayLocal()
  const [selected, setSelected] = useState(today)
  const [view, setView] = useState(() => {
    const d = parseLocalDate(today)
    return { year: d.getFullYear(), month: d.getMonth() + 1 }
  })
  const [content, setContent] = useState('')
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const [errorMsg, setErrorMsg] = useState('')

  const byDate = useMemo(() => new Map(t.rows.map((e) => [e.date, e])), [t.rows])
  const entry = byDate.get(selected)
  const grid = useMemo(() => buildMonthGrid(view.year, view.month), [view])

  // 날짜를 바꾸거나 그 날 기록을 처음 불러왔을 때만 내용을 채운다 (쓰는 중인 글을 덮지 않음)
  useEffect(() => {
    setContent(entry?.content ?? '')
    setStatus('idle')
  }, [selected, entry?.id])

  function shiftMonth(delta: number) {
    const d = new Date(view.year, view.month - 1 + delta, 1)
    setView({ year: d.getFullYear(), month: d.getMonth() + 1 })
  }

  function goToday() {
    const d = parseLocalDate(today)
    setView({ year: d.getFullYear(), month: d.getMonth() + 1 })
    setSelected(today)
  }

  async function save() {
    setStatus('saving')
    try {
      const text = content.trim() ? content : ''
      if (entry && !text) await t.remove(entry.id)
      else if (entry) await t.update(entry.id, { content: text })
      else if (text) await t.add({ date: selected, content: text })
      setStatus('saved')
    } catch (e) {
      setErrorMsg((e as Error).message)
      setStatus('error')
    }
  }

  if (t.error) return <ErrorBox message={t.error} onRetry={t.reload} />

  return (
    <div>
      <div className="page-head">
        <h1>📔 다이어리</h1>
      </div>
      <div className="diary">
        <div className="card">
          <div className="cal-head">
            <strong>
              {view.year}년 {view.month}월
            </strong>
            <button type="button" className="btn small" aria-label="이전 달" onClick={() => shiftMonth(-1)}>
              ◀
            </button>
            <button type="button" className="btn small" onClick={goToday}>
              오늘
            </button>
            <button type="button" className="btn small" aria-label="다음 달" onClick={() => shiftMonth(1)}>
              ▶
            </button>
          </div>
          <div className="cal">
            {WEEKDAYS.map((w) => (
              <div key={w} className="cal-wd">
                {w}
              </div>
            ))}
            {grid.flat().map((d, i) =>
              d ? (
                <button
                  key={d}
                  type="button"
                  className={'cal-day' + (d === today ? ' today' : '')}
                  data-testid={`day-${d}`}
                  data-has-entry={byDate.has(d) ? 'true' : 'false'}
                  aria-pressed={d === selected}
                  aria-label={formatKoreanDate(d)}
                  onClick={() => setSelected(d)}
                >
                  {Number(d.slice(8))}
                </button>
              ) : (
                <span key={'b' + i} />
              ),
            )}
          </div>
        </div>

        <div className="card form-grid">
          <label>
            <span style={{ fontSize: 15, fontWeight: 700, color: 'var(--fg)' }}>
              {formatKoreanDate(selected)}
              {selected === today && ' · 오늘'}
            </span>
            <span className="muted" style={{ fontSize: 12 }}>
              메모
            </span>
            <textarea
              aria-label="메모"
              value={content}
              disabled={t.loading}
              onChange={(e) => {
                setContent(e.target.value)
                setStatus('idle')
              }}
              placeholder="오늘 있었던 일, 해야 할 일을 적어 두세요"
            />
          </label>
          <div className="form-actions" style={{ alignItems: 'center' }}>
            {status === 'saved' && <span className="muted">저장했어요</span>}
            {status === 'error' && <span className="error-text">저장하지 못했어요 ({errorMsg})</span>}
            <button type="button" className="btn primary" disabled={status === 'saving' || t.loading} onClick={() => void save()}>
              저장
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
