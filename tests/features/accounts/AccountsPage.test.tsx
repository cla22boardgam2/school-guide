import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SessionContext } from '../../../src/auth/session'
import AccountsPage from '../../../src/features/accounts/AccountsPage'
import { VaultProvider } from '../../../src/features/accounts/VaultContext'
import { deriveKey, encryptJson, makeVerifier, newSalt } from '../../../src/lib/vault'
import { fake } from '../../helpers/mockSupabase'

vi.mock('../../../src/lib/supabase', () => import('../../helpers/mockSupabase'))

async function seedVaultWithAccount() {
  const salt = newSalt()
  const key = await deriveKey('right-pass', salt)
  const v = await makeVerifier(key)
  fake.seed('user_settings', [{ user_id: 'u1', seeded: true, vault_salt: salt, vault_verifier: v.verifier, vault_iv: v.iv }])
  const enc = await encryptJson(key, { username: 'school01', password: 'Neis!2026', memo: '행정실 문의' })
  fake.seed('accounts', [{ site_name: '나이스', url: 'https://neis.go.kr', ...enc }])
}

function renderPage() {
  return render(
    <SessionContext.Provider value={{ session: null, userId: 'u1', signOut: async () => {} }}>
      <VaultProvider>
        <AccountsPage />
      </VaultProvider>
    </SessionContext.Provider>,
  )
}

async function unlock(user: ReturnType<typeof userEvent.setup>, pw = 'right-pass') {
  await user.type(await screen.findByLabelText('잠금 비밀번호'), pw)
  await user.click(screen.getByRole('button', { name: '열기' }))
}

beforeEach(() => fake.reset())

describe('AccountsPage', () => {
  it('setup screen warns and requires matching confirmation', async () => {
    const user = userEvent.setup()
    renderPage()
    expect(await screen.findByText(/잠금 비밀번호를 잊으면 저장된 계정 정보는 복구할 수 없어요/)).toBeInTheDocument()
    await user.type(screen.getByLabelText('새 잠금 비밀번호'), 'abcd1234')
    await user.type(screen.getByLabelText('잠금 비밀번호 확인'), 'abcd12')
    expect(screen.getByText(/로그인 비밀번호와 다른/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '잠금 비밀번호 정하기' })).toBeDisabled()
    await user.type(screen.getByLabelText('잠금 비밀번호 확인'), '34')
    expect(screen.getByRole('button', { name: '잠금 비밀번호 정하기' })).toBeEnabled()
  })

  it('lock password needs at least 8 characters', async () => {
    const user = userEvent.setup()
    renderPage()
    await user.type(await screen.findByLabelText('새 잠금 비밀번호'), '1234567')
    await user.type(screen.getByLabelText('잠금 비밀번호 확인'), '1234567')
    expect(screen.getByRole('button', { name: '잠금 비밀번호 정하기' })).toBeDisabled()
    await user.type(screen.getByLabelText('새 잠금 비밀번호'), '8')
    await user.type(screen.getByLabelText('잠금 비밀번호 확인'), '8')
    expect(screen.getByRole('button', { name: '잠금 비밀번호 정하기' })).toBeEnabled()
  })

  it('account url without scheme becomes https link', async () => {
    await seedVaultWithAccount()
    fake.rows('accounts')[0].url = 'neis.go.kr'
    renderPage()
    expect(await screen.findByRole('link', { name: 'neis.go.kr' })).toHaveAttribute('href', 'https://neis.go.kr')
  })

  it('locked hides secrets but shows site names', async () => {
    await seedVaultWithAccount()
    renderPage()
    expect(await screen.findByText('나이스')).toBeInTheDocument()
    expect(screen.queryByText('school01')).not.toBeInTheDocument()
    expect(screen.getAllByText('🔒').length).toBeGreaterThan(0)
  })

  it('wrong lock password shows error', async () => {
    await seedVaultWithAccount()
    const user = userEvent.setup()
    renderPage()
    await unlock(user, 'nope')
    expect(await screen.findByText('잠금 비밀번호가 맞지 않아요')).toBeInTheDocument()
    expect(screen.queryByText('school01')).not.toBeInTheDocument()
  })

  it('unlocked shows id, hides password until 보기, copies password', async () => {
    await seedVaultWithAccount()
    const user = userEvent.setup()
    renderPage()
    await unlock(user)
    expect(await screen.findByText('school01')).toBeInTheDocument()
    expect(screen.queryByText('Neis!2026')).not.toBeInTheDocument()
    expect(screen.getByText('••••••')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '비밀번호 복사' }))
    expect(await navigator.clipboard.readText()).toBe('Neis!2026')
    await user.click(screen.getByRole('button', { name: '보기' }))
    expect(screen.getByText('Neis!2026')).toBeInTheDocument()
  })

  it('save encrypts: no plaintext reaches the table', async () => {
    await seedVaultWithAccount()
    const user = userEvent.setup()
    renderPage()
    await unlock(user)
    await screen.findByText('school01')
    await user.click(screen.getByRole('button', { name: '+ 계정 추가' }))
    const d = screen.getByRole('dialog')
    await user.type(within(d).getByLabelText('사이트 이름'), 'K-에듀파인')
    await user.type(within(d).getByLabelText('아이디'), 'edu-id-77')
    await user.type(within(d).getByLabelText('비밀번호'), 'Secret#99')
    await user.click(within(d).getByRole('button', { name: '저장' }))
    await waitFor(() => expect(fake.rows('accounts')).toHaveLength(2))
    const row = fake.rows('accounts')[1]
    expect(row.site_name).toBe('K-에듀파인')
    expect(row.secret).toBeTruthy()
    expect(row.iv).toBeTruthy()
    expect(JSON.stringify(row)).not.toContain('Secret#99')
    expect(JSON.stringify(row)).not.toContain('edu-id-77')
    expect(await screen.findByText('edu-id-77')).toBeInTheDocument()
  })
})
