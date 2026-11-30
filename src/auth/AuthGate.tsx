import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { seedIfNeeded } from '../lib/seed'
import { supabase, supabaseConfigured } from '../lib/supabase'
import LoginPage from './LoginPage'
import { SessionContext } from './session'

export default function AuthGate({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [ready, setReady] = useState(false)
  const seededFor = useRef<string | null>(null)

  useEffect(() => {
    let alive = true
    supabase.auth.getSession().then(({ data }) => {
      if (!alive) return
      setSession(data.session as Session | null)
      setReady(true)
    })
    const { data } = supabase.auth.onAuthStateChange((_ev, s) => setSession(s as Session | null))
    return () => {
      alive = false
      data.subscription.unsubscribe()
    }
  }, [])

  const userId = session?.user?.id ?? null

  useEffect(() => {
    if (userId && seededFor.current !== userId) {
      seededFor.current = userId
      void seedIfNeeded(userId)
    }
  }, [userId])

  if (!supabaseConfigured) {
    return (
      <div style={{ padding: 24 }} className="notice">
        Supabase 주소와 키가 설정되지 않았어요. 설치 안내(docs/설치안내.md)를 확인해 주세요.
      </div>
    )
  }
  if (!ready) return <p style={{ padding: 24 }} className="muted">불러오는 중…</p>
  if (!session) return <LoginPage />

  const signOut = async () => {
    await supabase.auth.signOut()
  }

  return <SessionContext.Provider value={{ session, userId, signOut }}>{children}</SessionContext.Provider>
}
