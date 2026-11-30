import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useTable } from '../../lib/useTable'
import type { Account } from '../../lib/types'
import type { AccountSecret } from '../../lib/vault'
import EmptyState from '../../ui/EmptyState'
import ErrorBox from '../../ui/ErrorBox'
import Modal from '../../ui/Modal'
import { normalizeUrl } from '../../lib/url'
import { MIN_LOCK_LENGTH, useVault } from './VaultContext'

type Draft = { id?: string; site_name: string; url: string } & AccountSecret

export default function AccountsPage() {
  const vault = useVault()
  const t = useTable<Account>('accounts', { orderBy: 'site_name', ascending: true })
  const [query, setQuery] = useState('')
  const [secrets, setSecrets] = useState<Record<string, AccountSecret | 'error'>>({})
  const [shown, setShown] = useState<Record<string, boolean>>({})
  const [copied, setCopied] = useState<string | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)

  const unlocked = vault.status === 'unlocked'

  // 풀렸을 때만 복호화, 잠기면 화면에서 지운다
  useEffect(() => {
    if (!unlocked) {
      setSecrets({})
      setShown({})
      return
    }
    let alive = true
    ;(async () => {
      const out: Record<string, AccountSecret | 'error'> = {}
      for (const a of t.rows) {
        try {
          out[a.id] = await vault.decrypt(a)
        } catch {
          out[a.id] = 'error'
        }
      }
      if (alive) setSecrets(out)
    })()
    return () => {
      alive = false
    }
  }, [unlocked, t.rows, vault])

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    return q ? t.rows.filter((a) => a.site_name.toLowerCase().includes(q) || a.url.toLowerCase().includes(q)) : t.rows
  }, [t.rows, query])

  async function copy(id: string, text: string) {
    await navigator.clipboard.writeText(text)
    setCopied(id)
    setTimeout(() => setCopied((c) => (c === id ? null : c)), 1500)
  }

  async function save(d: Draft) {
    const enc = await vault.encrypt({ username: d.username, password: d.password, memo: d.memo })
    const v = { site_name: d.site_name.trim(), url: normalizeUrl(d.url), ...enc }
    if (d.id) await t.update(d.id, v)
    else await t.add(v)
    setDraft(null)
  }

  async function remove(a: Account) {
    if (!window.confirm(`'${a.site_name}' 계정을 지울까요?`)) return
    await t.remove(a.id)
  }

  if (vault.status === 'loading') return <p className="muted">불러오는 중…</p>
  if (vault.status === 'error') return <ErrorBox message={vault.error ?? ''} onRetry={vault.reload} />
  if (vault.status === 'needs-setup') return <VaultSetup onSetup={vault.setup} />

  return (
    <div>
      <div className="page-head">
        <h1>🔑 사이트 계정</h1>
        <input className="search" placeholder="사이트 검색" value={query} onChange={(e) => setQuery(e.target.value)} />
        {unlocked ? (
          <>
            <button type="button" className="btn" onClick={vault.lock}>
              🔒 잠그기
            </button>
            <button
              type="button"
              className="btn primary"
              onClick={() => setDraft({ site_name: '', url: '', username: '', password: '', memo: '' })}
            >
              + 계정 추가
            </button>
          </>
        ) : null}
      </div>

      {!unlocked && <UnlockForm onUnlock={vault.unlock} />}

      {t.error ? (
        <ErrorBox message={t.error} onRetry={t.reload} />
      ) : t.loading ? (
        <p className="muted">불러오는 중…</p>
      ) : t.rows.length === 0 ? (
        <EmptyState text="아직 등록한 계정이 없어요" />
      ) : (
        <table className="table responsive">
          <thead>
            <tr>
              <th>사이트</th>
              <th>아이디</th>
              <th>비밀번호</th>
              <th>메모</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((a) => {
              const s = secrets[a.id]
              return (
                <tr key={a.id}>
                  <td>
                    <strong>{a.site_name}</strong>
                    {a.url && (
                      <div>
                        <a href={normalizeUrl(a.url) || undefined} target="_blank" rel="noreferrer noopener" style={{ fontSize: 12 }}>
                          {a.url}
                        </a>
                      </div>
                    )}
                  </td>
                  {!unlocked || !s ? (
                    <>
                      <td>🔒</td>
                      <td>🔒</td>
                      <td></td>
                      <td></td>
                    </>
                  ) : s === 'error' ? (
                    <td colSpan={4} className="error-text">
                      이 계정은 다른 잠금 비밀번호로 저장돼 있어서 열 수 없어요.
                    </td>
                  ) : (
                    <>
                      <td>
                        <span>{s.username}</span>{' '}
                        <button type="button" className="btn small" aria-label="아이디 복사" onClick={() => void copy(a.id + 'u', s.username)}>
                          {copied === a.id + 'u' ? '복사됨' : '복사'}
                        </button>
                      </td>
                      <td>
                        <span style={{ fontFamily: 'monospace' }}>{shown[a.id] ? s.password : '••••••'}</span>{' '}
                        <button type="button" className="btn small" onClick={() => setShown({ ...shown, [a.id]: !shown[a.id] })}>
                          {shown[a.id] ? '숨기기' : '보기'}
                        </button>{' '}
                        <button type="button" className="btn small" aria-label="비밀번호 복사" onClick={() => void copy(a.id + 'p', s.password)}>
                          {copied === a.id + 'p' ? '복사됨' : '복사'}
                        </button>
                      </td>
                      <td className="muted">{s.memo}</td>
                      <td>
                        <div style={{ display: 'flex', gap: 4, justifyContent: 'flex-end' }}>
                          <button type="button" className="btn small" onClick={() => setDraft({ id: a.id, site_name: a.site_name, url: a.url, ...s })}>
                            수정
                          </button>
                          <button type="button" className="btn small danger" onClick={() => void remove(a)}>
                            삭제
                          </button>
                        </div>
                      </td>
                    </>
                  )}
                </tr>
              )
            })}
          </tbody>
        </table>
      )}

      {draft && <AccountEditor draft={draft} onCancel={() => setDraft(null)} onSave={save} />}
    </div>
  )
}

function UnlockForm({ onUnlock }: { onUnlock: (pw: string) => Promise<boolean> }) {
  const [pw, setPw] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const ok = await onUnlock(pw)
    setBusy(false)
    if (!ok) setError('잠금 비밀번호가 맞지 않아요')
    else setPw('')
  }

  return (
    <form className="card" style={{ marginBottom: 14, display: 'flex', gap: 8, alignItems: 'flex-end', flexWrap: 'wrap' }} onSubmit={submit}>
      <label style={{ display: 'grid', gap: 4, flex: '1 1 220px', fontSize: 13 }} className="muted">
        잠금 비밀번호
        <input type="password" autoComplete="off" value={pw} onChange={(e) => setPw(e.target.value)} />
      </label>
      <button type="submit" className="btn primary" disabled={busy || !pw}>
        열기
      </button>
      {error && <div className="error-text" style={{ width: '100%' }}>{error}</div>}
      <div className="muted" style={{ width: '100%', fontSize: 12 }}>
        열면 10분 동안 보이고, 그 뒤나 새로고침하면 다시 잠겨요.
      </div>
    </form>
  )
}

function VaultSetup({ onSetup }: { onSetup: (pw: string) => Promise<void> }) {
  const [a, setA] = useState('')
  const [b, setB] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const ok = a.length >= MIN_LOCK_LENGTH && a === b

  return (
    <div style={{ maxWidth: 480 }}>
      <h1>🔑 사이트 계정</h1>
      <div className="card form-grid">
        <p style={{ margin: 0 }}>
          사이트 아이디·비밀번호는 <b>잠금 비밀번호</b>로 암호화해서 저장해요. 로그인 비밀번호와 다른 것으로 정해 주세요.
        </p>
        <div className="notice">
          ⚠️ <b>잠금 비밀번호를 잊으면 저장된 계정 정보는 복구할 수 없어요.</b> 어디에도 저장되지 않기 때문에 저도, Supabase도 찾아드릴 수 없어요.
        </div>
        <label>
          새 잠금 비밀번호
          <input type="password" autoComplete="new-password" value={a} onChange={(e) => setA(e.target.value)} />
        </label>
        <label>
          잠금 비밀번호 확인
          <input type="password" autoComplete="new-password" value={b} onChange={(e) => setB(e.target.value)} />
        </label>
        {b && a !== b && <div className="error-text">두 비밀번호가 달라요</div>}
        {a && a.length < MIN_LOCK_LENGTH && <div className="muted" style={{ fontSize: 12 }}>{MIN_LOCK_LENGTH}자 이상으로 정해 주세요. 짧으면 암호화가 쉽게 풀릴 수 있어요.</div>}
        {error && <div className="error-text">{error}</div>}
        <div className="form-actions">
          <button
            type="button"
            className="btn primary"
            disabled={!ok || busy}
            onClick={() => {
              setBusy(true)
              onSetup(a).catch((e: Error) => {
                setError(`저장하지 못했어요 (${e.message})`)
                setBusy(false)
              })
            }}
          >
            잠금 비밀번호 정하기
          </button>
        </div>
      </div>
    </div>
  )
}

function AccountEditor({ draft, onCancel, onSave }: { draft: Draft; onCancel: () => void; onSave: (d: Draft) => Promise<void> }) {
  const [d, setD] = useState(draft)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  return (
    <Modal title={d.id ? '계정 수정' : '계정 추가'} onClose={onCancel}>
      <div className="form-grid">
        <label>
          사이트 이름
          <input value={d.site_name} placeholder="예: 나이스" onChange={(e) => setD({ ...d, site_name: e.target.value })} />
        </label>
        <label>
          주소
          <input value={d.url} placeholder="https://" onChange={(e) => setD({ ...d, url: e.target.value })} />
        </label>
        <label>
          아이디
          <input value={d.username} autoComplete="off" onChange={(e) => setD({ ...d, username: e.target.value })} />
        </label>
        <label>
          비밀번호
          <input value={d.password} autoComplete="off" onChange={(e) => setD({ ...d, password: e.target.value })} />
        </label>
        <label>
          메모
          <input value={d.memo} onChange={(e) => setD({ ...d, memo: e.target.value })} />
        </label>
        {error && <div className="error-text">{error}</div>}
        <div className="form-actions">
          <button type="button" className="btn" onClick={onCancel}>
            취소
          </button>
          <button
            type="button"
            className="btn primary"
            disabled={busy || !d.site_name.trim()}
            onClick={() => {
              setBusy(true)
              onSave(d).catch((e: Error) => {
                setError(`저장하지 못했어요 (${e.message})`)
                setBusy(false)
              })
            }}
          >
            저장
          </button>
        </div>
      </div>
    </Modal>
  )
}
