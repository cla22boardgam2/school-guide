import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import DiaryPage from '../../../src/features/diary/DiaryPage'
import { todayLocal } from '../../../src/lib/date'
import { fake } from '../../helpers/mockSupabase'

vi.mock('../../../src/lib/supabase', () => import('../../helpers/mockSupabase'))

const today = todayLocal()
const otherDay = today.slice(0, 8) + (today.endsWith('-01') ? '02' : '01')

beforeEach(() => {
  fake.reset()
})

describe('DiaryPage', () => {
  it('opens today by default', async () => {
    render(<DiaryPage />)
    const cell = await screen.findByTestId(`day-${today}`)
    expect(cell).toHaveAttribute('aria-pressed', 'true')
  })

  it('dot on days with entry and shows content', async () => {
    fake.seed('diary', [{ date: today, content: '학부모 상담 2건' }])
    render(<DiaryPage />)
    await waitFor(() => expect(screen.getByTestId(`day-${today}`)).toHaveAttribute('data-has-entry', 'true'))
    expect(screen.getByTestId(`day-${otherDay}`)).toHaveAttribute('data-has-entry', 'false')
    await waitFor(() => expect(screen.getByLabelText('메모')).toHaveValue('학부모 상담 2건'))
  })

  it('save adds when no entry, updates when present', async () => {
    render(<DiaryPage />)
    const box = await screen.findByLabelText('메모')
    await userEvent.type(box, '첫 메모')
    await userEvent.click(screen.getByRole('button', { name: '저장' }))
    await waitFor(() => expect(fake.rows('diary')).toHaveLength(1))
    expect(fake.rows('diary')[0]).toMatchObject({ date: today, content: '첫 메모' })
    await userEvent.type(screen.getByLabelText('메모'), ' 추가')
    await userEvent.click(screen.getByRole('button', { name: '저장' }))
    await waitFor(() => expect(fake.rows('diary')[0].content).toBe('첫 메모 추가'))
    expect(fake.rows('diary')).toHaveLength(1)
  })

  it('clearing content removes the entry', async () => {
    fake.seed('diary', [{ date: today, content: '지울 메모' }])
    render(<DiaryPage />)
    await waitFor(() => expect(screen.getByLabelText('메모')).toHaveValue('지울 메모'))
    await userEvent.clear(screen.getByLabelText('메모'))
    await userEvent.click(screen.getByRole('button', { name: '저장' }))
    await waitFor(() => expect(fake.rows('diary')).toHaveLength(0))
  })

  it('selecting another day loads its content', async () => {
    fake.seed('diary', [{ date: otherDay, content: '다른 날' }])
    render(<DiaryPage />)
    await userEvent.click(await screen.findByTestId(`day-${otherDay}`))
    expect(screen.getByLabelText('메모')).toHaveValue('다른 날')
  })
})
