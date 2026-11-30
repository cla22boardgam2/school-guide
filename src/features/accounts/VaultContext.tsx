import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { useSession } from '../../auth/session'
import { supabase } from '../../lib/supabase'
import type { Account, UserSettings } from '../../lib/types'
import { checkKey, decryptJson, deriveKey, encryptJson, makeVerifier, newSalt, type AccountSecret } from '../../lib/vault'

export const AUTO_LOCK_MS = 10 * 60 * 1000

export type VaultStatus = 'loading' | 'needs-setup' | 'locked' | 'unlocked' | 'error'

export type VaultApi = {
  status: VaultStatus
  error: string | null
  setup(pw: string): Promise<void>
  unlock(pw: string): Promise<boolean>
  lock(): void
  encrypt(d: AccountSecret): Promise<{ secret: string; iv: string }>
  decrypt(a: Account): Promise<AccountSecret>
  reload(): Promise<void>
}

const VaultContext = createContext<VaultApi | null>(null)

export function VaultProvider({ children }: { children: ReactNode }) {
  const { userId } = useSession()
  const [status, setStatus] = useState<VaultStatus>('loading')
  const [error, setError] = useState<string | null>(null)
  const settings = useRef<Pick<UserSettings, 'vault_salt' | 'vault_verifier' | 'vault_iv'> | null>(null)
  // 키는 메모리에만 둔다 (새로고침하면 사라짐)
  const keyRef = useRef<CryptoKey | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const lock = useCallback(() => {
    keyRef.current = null
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
    setStatus((s) => (s === 'unlocked' ? 'locked' : s))
  }, [])

  const startTimer = useCallback(() => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(lock, AUTO_LOCK_MS)
  }, [lock])

  const reload = useCallback(async () => {
    if (!userId) return
    setStatus('loading')
    const { data, error } = await supabase.from('user_settings').select('*').eq('user_id', userId).maybeSingle()
    if (error) {
      setError(error.message)
      setStatus('error')
      return
    }
    setError(null)
    const row = data as UserSettings | null
    settings.current = row
    setStatus(row?.vault_verifier && row.vault_salt && row.vault_iv ? (keyRef.current ? 'unlocked' : 'locked') : 'needs-setup')
  }, [userId])

  useEffect(() => {
    void reload()
  }, [reload])

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current)
  }, [])

  const setup = useCallback(
    async (pw: string) => {
      if (!userId) throw new Error('로그인이 필요해요')
      const salt = newSalt()
      const key = await deriveKey(pw, salt)
      const v = await makeVerifier(key)
      const patch = { user_id: userId, vault_salt: salt, vault_verifier: v.verifier, vault_iv: v.iv }
      const { error } = await supabase.from('user_settings').upsert(patch, { onConflict: 'user_id' })
      if (error) throw new Error(error.message)
      settings.current = patch
      keyRef.current = key
      setStatus('unlocked')
      startTimer()
    },
    [userId, startTimer],
  )

  const unlock = useCallback(
    async (pw: string) => {
      const s = settings.current
      if (!s?.vault_salt || !s.vault_verifier || !s.vault_iv) return false
      const key = await deriveKey(pw, s.vault_salt)
      if (!(await checkKey(key, s.vault_verifier, s.vault_iv))) return false
      keyRef.current = key
      setStatus('unlocked')
      startTimer()
      return true
    },
    [startTimer],
  )

  const encrypt = useCallback(async (d: AccountSecret) => {
    if (!keyRef.current) throw new Error('잠겨 있어요')
    return encryptJson(keyRef.current, d)
  }, [])

  const decrypt = useCallback(async (a: Account) => {
    if (!keyRef.current) throw new Error('잠겨 있어요')
    return decryptJson<AccountSecret>(keyRef.current, a.secret, a.iv)
  }, [])

  return (
    <VaultContext.Provider value={{ status, error, setup, unlock, lock, encrypt, decrypt, reload }}>{children}</VaultContext.Provider>
  )
}

export function useVault(): VaultApi {
  const v = useContext(VaultContext)
  if (!v) throw new Error('VaultProvider 가 필요해요')
  return v
}
