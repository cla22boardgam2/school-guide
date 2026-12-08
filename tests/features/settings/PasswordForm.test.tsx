import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import PasswordForm from '../../../src/features/settings/PasswordForm'
import { fake } from '../../helpers/mockSupabase'

vi.mock('../../../src/lib/supabase', () => import('../../helpers/mockSupabase'))

beforeEach(() => fake.reset())

async function fill(current: string, next: string, confirm: string) {
  if (current) await userEvent.type(screen.getByLabelText('지금 비밀번호'), current)
  if (next) await userEvent.type(screen.getByLabelText('새 비밀번호'), next)
  if (confirm) await userEvent.type(screen.getByLabelText('새 비밀번호 확인'), confirm)
  await userEvent.click(screen.getByRole('button', { name: '비밀번호 바꾸기' }))
}

describe('PasswordForm', () => {
  it('rejects a new password shorter than 8 characters', async () => {
    render(<PasswordForm email="t@school.kr" />)
    await fill('oldpass12', 'short', 'short')
    expect(await screen.findByText('새 비밀번호는 8자 이상으로 정해 주세요')).toBeInTheDocument()
    expect(fake.updateUserCalls).toHaveLength(0)
  })

  it('rejects when the two new passwords differ', async () => {
    render(<PasswordForm email="t@school.kr" />)
    await fill('oldpass12', 'newpass123', 'newpass124')
    expect(await screen.findByText('새 비밀번호 두 칸이 서로 달라요')).toBeInTheDocument()
    expect(fake.updateUserCalls).toHaveLength(0)
  })

  it('checks the current password before changing', async () => {
    fake.failSignIn = true
    render(<PasswordForm email="t@school.kr" />)
    await fill('wrongpass', 'newpass123', 'newpass123')
    expect(await screen.findByText('지금 비밀번호가 맞지 않아요')).toBeInTheDocument()
    expect(fake.signInCalls).toEqual([{ email: 't@school.kr', password: 'wrongpass' }])
    expect(fake.updateUserCalls).toHaveLength(0)
  })

  it('changes the password and clears the fields', async () => {
    render(<PasswordForm email="t@school.kr" />)
    await fill('oldpass12', 'newpass123', 'newpass123')
    expect(await screen.findByText('비밀번호를 바꿨어요. 다음 로그인부터 새 비밀번호를 쓰세요.')).toBeInTheDocument()
    expect(fake.updateUserCalls).toEqual([{ password: 'newpass123' }])
    expect(screen.getByLabelText('지금 비밀번호')).toHaveValue('')
    expect(screen.getByLabelText('새 비밀번호')).toHaveValue('')
    expect(screen.getByLabelText('새 비밀번호 확인')).toHaveValue('')
  })

  it('explains when the new password equals the old one', async () => {
    fake.failUpdateUser = { message: 'New password should be different from the old password.', code: 'same_password' }
    render(<PasswordForm email="t@school.kr" />)
    await fill('samepass12', 'samepass12', 'samepass12')
    expect(await screen.findByText('지금과 다른 비밀번호로 정해 주세요')).toBeInTheDocument()
  })

  it('shows other server errors', async () => {
    fake.failUpdateUser = { message: 'Password is known to be weak', code: 'weak_password' }
    render(<PasswordForm email="t@school.kr" />)
    await fill('oldpass12', 'newpass123', 'newpass123')
    expect(await screen.findByText('비밀번호를 바꾸지 못했어요 (Password is known to be weak)')).toBeInTheDocument()
  })
})
