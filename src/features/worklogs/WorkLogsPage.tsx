import { useMemo, useState, type KeyboardEvent } from 'react'
import { useSession } from '../../auth/session'
import { formatKoreanDate, todayLocal } from '../../lib/date'
import { supabase } from '../../lib/supabase'
import { useTable } from '../../lib/useTable'
import type { WorkFile, WorkLog } from '../../lib/types'
import EmptyState from '../../ui/EmptyState'
import ErrorBox from '../../ui/ErrorBox'
import Modal from '../../ui/Modal'
import { MAX_FILE_BYTES, downloadWorkFile, formatSize, removeStorageFiles, uploadWorkFile } from './files'
import { allTags, filterWorkLogs, splitTags } from './filterLogs'

type Draft = { id?: string; date: string; title: string; memo: string; tags: string[] }

export default function WorkLogsPage() {
  const { userId } = useSession()
  const logs = useTable<WorkLog>('work_logs', { orderBy: 'date', ascending: false })
  const files = useTable<WorkFile>('work_files', { orderBy: 'created_at', ascending: true })
  const [query, setQuery] = useState('')
  const [tag, setTag] = useState<string | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const shown = useMemo(() => filterWorkLogs(logs.rows, query, tag), [logs.rows, query, tag])
  const tags = useMemo(() => allTags(logs.rows), [logs.rows])
  const filesByLog = useMemo(() => {
    const m = new Map<string, WorkFile[]>()
    for (const f of files.rows) {
      if (!m.has(f.work_log_id)) m.set(f.work_log_id, [])
      m.get(f.work_log_id)!.push(f)
    }
    return m
  }, [files.rows])

  async function save(d: Draft, newFiles: File[], removed: WorkFile[]) {
    if (!userId) throw new Error('로그인이 필요해요')
    const v = { date: d.date, title: d.title.trim(), memo: d.memo, tags: d.tags }
    let id = d.id
    if (id) await logs.update(id, v)
    else id = (await logs.add(v)).id
    const failed: string[] = []
    for (const f of newFiles) {
      try {
        await uploadWorkFile(userId, id, f)
      } catch (e) {
        failed.push(`${f.name}: ${(e as Error).message}`)
      }
    }
    if (removed.length) {
      await removeStorageFiles(removed)
      await supabase.from('work_files').delete().in('id', removed.map((f) => f.id))
    }
    await files.reload()
    setDraft(null)
    if (failed.length) setActionError(`올리지 못한 파일이 있어요 — ${failed.join(', ')}`)
  }

  async function remove(l: WorkLog) {
    if (!window.confirm(`'${l.title}' 기록과 첨부파일을 모두 지울까요?`)) return
    try {
      await removeStorageFiles(filesByLog.get(l.id) ?? [])
      await logs.remove(l.id)
      await files.reload()
    } catch (e) {
      setActionError(`지우지 못했어요 (${(e as Error).message})`)
    }
  }

  async function download(f: WorkFile) {
    try {
      await downloadWorkFile(f)
    } catch (e) {
      setActionError(`내려받지 못했어요 (${(e as Error).message})`)
    }
  }

  const error = logs.error ?? files.error

  return (
    <div>
      <div className="page-head">
        <h1>🗂 업무 기록</h1>
        <input className="search" placeholder="제목·메모·태그 검색" value={query} onChange={(e) => setQuery(e.target.value)} />
        <button
          type="button"
          className="btn primary"
          onClick={() => setDraft({ date: todayLocal(), title: '', memo: '', tags: [] })}
        >
          + 새 기록
        </button>
      </div>

      {tags.length > 0 && (
        <div data-testid="tag-bar" style={{ marginBottom: 12 }}>
          {tags.map((t) => (
            <button key={t} type="button" className={'tag' + (tag === t ? ' on' : '')} onClick={() => setTag(tag === t ? null : t)}>
              #{t}
            </button>
          ))}
        </div>
      )}

      {actionError && (
        <div className="notice" role="alert">
          {actionError}{' '}
          <button type="button" className="btn small" onClick={() => setActionError(null)}>
            닫기
          </button>
        </div>
      )}

      {error ? (
        <ErrorBox
          message={error}
          onRetry={() => {
            void logs.reload()
            void files.reload()
          }}
        />
      ) : logs.loading ? (
        <p className="muted">불러오는 중…</p>
      ) : logs.rows.length === 0 ? (
        <EmptyState text="아직 기록이 없어요. 오늘 한 일을 남겨 보세요." />
      ) : shown.length === 0 ? (
        <EmptyState text="찾는 기록이 없어요" />
      ) : (
        <div style={{ display: 'grid', gap: 10 }}>
          {shown.map((l) => (
            <article key={l.id} className="card">
              <div style={{ display: 'flex', gap: 10, alignItems: 'baseline', flexWrap: 'wrap' }}>
                <span className="muted" style={{ minWidth: 80 }}>
                  {formatKoreanDate(l.date)}
                </span>
                <strong data-testid="log-title" style={{ fontSize: 15, marginRight: 'auto' }}>
                  {l.title}
                </strong>
                <button
                  type="button"
                  className="btn small"
                  onClick={() => setDraft({ id: l.id, date: l.date, title: l.title, memo: l.memo, tags: [...l.tags] })}
                >
                  수정
                </button>
                <button type="button" className="btn small danger" onClick={() => void remove(l)}>
                  삭제
                </button>
              </div>
              {l.tags.length > 0 && (
                <div style={{ marginTop: 4 }}>
                  {l.tags.map((t) => (
                    <span key={t} className="tag" onClick={() => setTag(t)}>
                      #{t}
                    </span>
                  ))}
                </div>
              )}
              {l.memo && <div style={{ whiteSpace: 'pre-wrap', marginTop: 6 }}>{l.memo}</div>}
              {(filesByLog.get(l.id) ?? []).length > 0 && (
                <div style={{ marginTop: 8, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {(filesByLog.get(l.id) ?? []).map((f) => (
                    <button key={f.id} type="button" className="btn small" title="내려받기" onClick={() => void download(f)}>
                      📎 <span>{f.file_name}</span> <span className="muted">{formatSize(f.size)}</span>
                    </button>
                  ))}
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      {draft && (
        <LogEditor draft={draft} existing={draft.id ? filesByLog.get(draft.id) ?? [] : []} onCancel={() => setDraft(null)} onSave={save} />
      )}
    </div>
  )
}

function LogEditor({
  draft,
  existing,
  onCancel,
  onSave,
}: {
  draft: Draft
  existing: WorkFile[]
  onCancel: () => void
  onSave: (d: Draft, newFiles: File[], removed: WorkFile[]) => Promise<void>
}) {
  const [d, setD] = useState(draft)
  const [tagText, setTagText] = useState('')
  const [newFiles, setNewFiles] = useState<File[]>([])
  const [removed, setRemoved] = useState<WorkFile[]>([])
  const [rejected, setRejected] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const commitTags = (text = tagText) => {
    const add = splitTags(text).filter((t) => !d.tags.includes(t))
    if (add.length) setD((x) => ({ ...x, tags: [...x.tags, ...add] }))
    setTagText('')
    return add
  }

  const onTagKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      commitTags()
    }
  }

  function pick(list: FileList | null) {
    if (!list) return
    const ok: File[] = []
    const bad: string[] = []
    for (const f of Array.from(list)) {
      if (f.size > MAX_FILE_BYTES) bad.push(`${f.name} — 20MB가 넘어서 올릴 수 없어요`)
      else ok.push(f)
    }
    setNewFiles((x) => [...x, ...ok])
    setRejected(bad)
  }

  async function submit() {
    setBusy(true)
    setError(null)
    const pending = splitTags(tagText).filter((t) => !d.tags.includes(t))
    try {
      await onSave({ ...d, tags: [...d.tags, ...pending] }, newFiles, removed)
    } catch (e) {
      setError(`저장하지 못했어요 (${(e as Error).message})`)
      setBusy(false)
    }
  }

  const keep = existing.filter((f) => !removed.includes(f))

  return (
    <Modal title={d.id ? '기록 수정' : '새 기록'} onClose={onCancel}>
      <div className="form-grid">
        <label>
          날짜
          <input type="date" value={d.date} onChange={(e) => setD({ ...d, date: e.target.value })} />
        </label>
        <label>
          제목
          <input value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} placeholder="예: 현장체험학습 계획서 기안" />
        </label>
        <label>
          메모
          <textarea value={d.memo} onChange={(e) => setD({ ...d, memo: e.target.value })} />
        </label>
        <label>
          태그
          <input
            value={tagText}
            onChange={(e) => setTagText(e.target.value)}
            onKeyDown={onTagKey}
            onBlur={() => commitTags()}
            placeholder="쉼표나 Enter로 구분 (예: 체험학습, 방과후)"
          />
        </label>
        {d.tags.length > 0 && (
          <div>
            {d.tags.map((t) => (
              <span key={t} className="tag on" onClick={() => setD({ ...d, tags: d.tags.filter((x) => x !== t) })} title="눌러서 빼기">
                #{t} ✕
              </span>
            ))}
          </div>
        )}
        <label>
          첨부파일
          <input type="file" multiple onChange={(e) => pick(e.target.files)} />
        </label>
        <div className="muted" style={{ fontSize: 12, marginTop: -4 }}>
          한글·PDF 등, 파일 하나에 20MB까지
        </div>
        {(keep.length > 0 || newFiles.length > 0) && (
          <div style={{ display: 'grid', gap: 4 }}>
            {keep.map((f) => (
              <div key={f.id} style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                📎 <span>{f.file_name}</span>
                <button type="button" className="btn icon" aria-label={`${f.file_name} 빼기`} onClick={() => setRemoved([...removed, f])}>
                  ✕
                </button>
              </div>
            ))}
            {newFiles.map((f, i) => (
              <div key={i} style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                🆕 <span>{f.name}</span> <span className="muted">{formatSize(f.size)}</span>
                <button type="button" className="btn icon" aria-label={`${f.name} 빼기`} onClick={() => setNewFiles(newFiles.filter((_, j) => j !== i))}>
                  ✕
                </button>
              </div>
            ))}
          </div>
        )}
        {rejected.map((r) => (
          <div key={r} className="error-text">
            {r}
          </div>
        ))}
        {error && <div className="error-text">{error}</div>}
        <div className="form-actions">
          <button type="button" className="btn" onClick={onCancel}>
            취소
          </button>
          <button type="button" className="btn primary" disabled={busy || !d.title.trim() || !d.date} onClick={() => void submit()}>
            {busy ? '저장 중…' : '저장'}
          </button>
        </div>
      </div>
    </Modal>
  )
}
