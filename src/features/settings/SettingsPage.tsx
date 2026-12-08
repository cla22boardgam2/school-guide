import { useState } from 'react'
import { useSession } from '../../auth/session'
import { exportAll } from '../../lib/exportAll'
import PasswordForm from './PasswordForm'

export default function SettingsPage() {
  const { session, signOut } = useSession()
  const [state, setState] = useState<'idle' | 'busy' | 'done' | 'error'>('idle')
  const [message, setMessage] = useState('')

  async function run() {
    setState('busy')
    try {
      const { missing } = await exportAll()
      setState('done')
      setMessage(missing.length ? `받지 못한 파일이 있어요: ${missing.join(', ')}` : '백업 파일을 내려받았어요.')
    } catch (e) {
      setState('error')
      setMessage(`백업하지 못했어요 (${(e as Error).message})`)
    }
  }

  return (
    <div style={{ maxWidth: 560 }}>
      <h1>⚙️ 설정</h1>
      <section className="card" style={{ marginBottom: 12 }}>
        <h2>전체 내보내기 (백업)</h2>
        <p className="muted" style={{ marginTop: 0 }}>
          모든 내용과 첨부파일을 zip 파일 하나로 내려받아요. 사이트 계정은 암호화된 상태 그대로 들어가요. 학기마다 한 번 백업해 두세요.
        </p>
        <button type="button" className="btn primary" disabled={state === 'busy'} onClick={() => void run()}>
          {state === 'busy' ? '만드는 중…' : '전체 내보내기'}
        </button>
        {message && (
          <div className={state === 'error' ? 'error-text' : 'muted'} style={{ marginTop: 8 }}>
            {message}
          </div>
        )}
      </section>
      <section className="card">
        <h2>계정</h2>
        <p className="muted" style={{ marginTop: 0 }}>
          {session?.user?.email} 로 로그인되어 있어요.
        </p>
        <button type="button" className="btn" onClick={() => void signOut()}>
          로그아웃
        </button>
      </section>
      {session?.user?.email && (
        <section className="card" style={{ marginTop: 12 }}>
          <h2>로그인 비밀번호 바꾸기</h2>
          <p className="muted" style={{ marginTop: 0 }}>
            처음 받은 임시 비밀번호는 여기서 나만 아는 비밀번호로 바꿔 주세요. 다른 사이트에서 쓰는 비밀번호와 다르게 정하는 게 안전해요. (사이트 계정의 잠금 비밀번호와는 따로예요.)
          </p>
          <PasswordForm email={session.user.email} />
        </section>
      )}
    </div>
  )
}
