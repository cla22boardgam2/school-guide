import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import AuthGate from '../../src/auth/AuthGate'
import { fake } from '../helpers/mockSupabase'

vi.mock('../../src/lib/supabase', () => import('../helpers/mockSupabase'))

beforeEach(() => fake.reset())

describe('AuthGate', () => {
  it('shows login when no session', async () => {
    fake.session = null
    render(<AuthGate><p>비밀 내용</p></AuthGate>)
    expect(await screen.findByLabelText('이메일')).toBeInTheDocument()
    expect(screen.getByLabelText('비밀번호')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '로그인' })).toBeInTheDocument()
    expect(screen.queryByText('비밀 내용')).not.toBeInTheDocument()
  })

  it('shows children when session', async () => {
    render(<AuthGate><p>비밀 내용</p></AuthGate>)
    expect(await screen.findByText('비밀 내용')).toBeInTheDocument()
  })

  it('shows error on wrong password', async () => {
    fake.session = null
    fake.failSignIn = true
    render(<AuthGate><p>비밀 내용</p></AuthGate>)
    await userEvent.type(await screen.findByLabelText('이메일'), 't@school.kr')
    await userEvent.type(screen.getByLabelText('비밀번호'), 'wrong')
    await userEvent.click(screen.getByRole('button', { name: '로그인' }))
    expect(await screen.findByText('이메일 또는 비밀번호가 맞지 않아요')).toBeInTheDocument()
  })

  it('logs in and shows children', async () => {
    fake.session = null
    render(<AuthGate><p>비밀 내용</p></AuthGate>)
    await userEvent.type(await screen.findByLabelText('이메일'), 't@school.kr')
    await userEvent.type(screen.getByLabelText('비밀번호'), 'right')
    await userEvent.click(screen.getByRole('button', { name: '로그인' }))
    expect(await screen.findByText('비밀 내용')).toBeInTheDocument()
  })

  it('seeds approval lines after login', async () => {
    render(<AuthGate><p>비밀 내용</p></AuthGate>)
    await screen.findByText('비밀 내용')
    await vi.waitFor(() => expect(fake.rows('approval_lines')).toHaveLength(5))
  })
})
