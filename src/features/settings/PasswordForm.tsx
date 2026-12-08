import { useState, type FormEvent } from 'react'
import { supabase } from '../../lib/supabase'

const MIN_LENGTH = 8

/** 로그인 비밀번호 바꾸기. 지금 비밀번호를 먼저 확인한 뒤에만 바꾼다. */
export default function PasswordForm({ email }: { email: string }) {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setResult(null)
    if (next.length < MIN_LENGTH) return setResult({ ok: false, text: `새 비밀번호는 ${MIN_LENGTH}자 이상으로 정해 주세요` })
    if (next !== confirm) return setResult({ ok: false, text: '새 비밀번호 두 칸이 서로 달라요' })

    setBusy(true)
    try {
      const check = await supabase.auth.signInWithPassword({ email, password: current })
      if (check.error) return setResult({ ok: false, text: '지금 비밀번호가 맞지 않아요' })

      const { error } = await supabase.auth.updateUser({ password: next })
      if (error) {
        const same = (error as { code?: string }).code === 'same_password'
        return setResult({ ok: false, text: same ? '지금과 다른 비밀번호로 정해 주세요' : `비밀번호를 바꾸지 못했어요 (${error.message})` })
      }
      setCurrent('')
      setNext('')
      setConfirm('')
      setResult({ ok: true, text: '비밀번호를 바꿨어요. 다음 로그인부터 새 비밀번호를 쓰세요.' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="form-grid" onSubmit={submit}>
      <label>
        지금 비밀번호
        <input type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} required />
      </label>
      <label>
        새 비밀번호
        <input type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} required />
      </label>
      <label>
        새 비밀번호 확인
        <input type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
      </label>
      {result && <div className={result.ok ? 'muted' : 'error-text'}>{result.text}</div>}
      <div className="form-actions" style={{ justifyContent: 'flex-start' }}>
        <button type="submit" className="btn primary" disabled={busy}>
          {busy ? '바꾸는 중…' : '비밀번호 바꾸기'}
        </button>
      </div>
    </form>
  )
}
