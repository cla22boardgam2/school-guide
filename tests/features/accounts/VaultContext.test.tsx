import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SessionContext } from '../../../src/auth/session'
import { AUTO_LOCK_MS, VaultProvider, useVault } from '../../../src/features/accounts/VaultContext'
import { deriveKey, makeVerifier, newSalt } from '../../../src/lib/vault'
import { fake } from '../../helpers/mockSupabase'

vi.mock('../../../src/lib/supabase', () => import('../../helpers/mockSupabase'))

const wrapper = ({ children }: { children: ReactNode }) => (
  <SessionContext.Provider value={{ session: null, userId: 'u1', signOut: async () => {} }}>
    <VaultProvider>{children}</VaultProvider>
  </SessionContext.Provider>
)

export async function seedVault(password: string) {
  const salt = newSalt()
  const key = await deriveKey(password, salt)
  const v = await makeVerifier(key)
  fake.seed('user_settings', [{ user_id: 'u1', seeded: true, vault_salt: salt, vault_verifier: v.verifier, vault_iv: v.iv }])
  return key
}

beforeEach(() => fake.reset())
afterEach(() => vi.useRealTimers())

describe('VaultContext', () => {
  it('needs setup when no verifier', async () => {
    fake.seed('user_settings', [{ user_id: 'u1', seeded: true, vault_salt: null, vault_verifier: null, vault_iv: null }])
    const { result } = renderHook(() => useVault(), { wrapper })
    await waitFor(() => expect(result.current.status).toBe('needs-setup'))
  })

  it('setup stores verifier, not the password', async () => {
    const { result } = renderHook(() => useVault(), { wrapper })
    await waitFor(() => expect(result.current.status).toBe('needs-setup'))
    await act(() => result.current.setup('나의잠금비밀1234'))
    expect(result.current.status).toBe('unlocked')
    const row = fake.rows('user_settings')[0]
    expect(row.vault_verifier).toBeTruthy()
    expect(JSON.stringify(row)).not.toContain('나의잠금1234')
  })

  it('setup refuses when another device already set a lock password', async () => {
    const { result } = renderHook(() => useVault(), { wrapper })
    await waitFor(() => expect(result.current.status).toBe('needs-setup'))
    await seedVault('phone-pass-123')
    const before = JSON.stringify(fake.rows('user_settings'))
    await act(async () => {
      await expect(result.current.setup('pc-pass-12345')).rejects.toThrow('이미 다른 기기에서')
    })
    expect(JSON.stringify(fake.rows('user_settings'))).toBe(before)
    expect(result.current.status).toBe('locked')
  })

  it('min length enforced in setup too', async () => {
    const { result } = renderHook(() => useVault(), { wrapper })
    await waitFor(() => expect(result.current.status).toBe('needs-setup'))
    await expect(result.current.setup('short')).rejects.toThrow('8자')
  })

  it('unlock with wrong password stays locked and changes nothing', async () => {
    await seedVault('right-pass')
    const before = JSON.stringify(fake.rows('user_settings'))
    const { result } = renderHook(() => useVault(), { wrapper })
    await waitFor(() => expect(result.current.status).toBe('locked'))
    let ok = true
    await act(async () => {
      ok = await result.current.unlock('wrong-pass')
    })
    expect(ok).toBe(false)
    expect(result.current.status).toBe('locked')
    expect(JSON.stringify(fake.rows('user_settings'))).toBe(before)
    expect(fake.calls.filter((c) => c.table === 'user_settings' && c.action !== 'select')).toEqual([])
  })

  it('auto locks after 10 minutes', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    await seedVault('right-pass')
    const { result } = renderHook(() => useVault(), { wrapper })
    await waitFor(() => expect(result.current.status).toBe('locked'))
    await act(async () => {
      expect(await result.current.unlock('right-pass')).toBe(true)
    })
    expect(AUTO_LOCK_MS).toBe(10 * 60 * 1000)
    act(() => vi.advanceTimersByTime(AUTO_LOCK_MS - 1000))
    expect(result.current.status).toBe('unlocked')
    act(() => vi.advanceTimersByTime(1000))
    expect(result.current.status).toBe('locked')
  })

  it('encrypt then decrypt round trips while unlocked', async () => {
    await seedVault('right-pass')
    const { result } = renderHook(() => useVault(), { wrapper })
    await waitFor(() => expect(result.current.status).toBe('locked'))
    await act(async () => {
      await result.current.unlock('right-pass')
    })
    const enc = await result.current.encrypt({ username: 'id1', password: 'pw1', memo: 'm' })
    const dec = await result.current.decrypt({ id: 'a', created_at: '', updated_at: '', site_name: 's', url: '', ...enc })
    expect(dec).toEqual({ username: 'id1', password: 'pw1', memo: 'm' })
  })
})
