import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import HomePage from '../../../src/features/home/HomePage'
import { todayLocal } from '../../../src/lib/date'
import { SEED_APPROVAL_LINES } from '../../../src/lib/seed'
import { fake } from '../../helpers/mockSupabase'

vi.mock('../../../src/lib/supabase', () => import('../../helpers/mockSupabase'))

function renderHome() {
  return render(
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/approval" element={<p>결재라인 화면</p>} />
      </Routes>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  fake.reset()
  fake.seed('approval_lines', SEED_APPROVAL_LINES.map((l, i) => ({ ...l, favorite: i !== 2 })))
  fake.seed('contacts', [
    { department: '교무실', name: '박○○', role: '교감', extension: '100', memo: '', favorite: true },
    { department: '3학년', name: '최○○', role: '3-1 담임', extension: '231', memo: '', favorite: false },
  ])
  fake.seed('diary', [{ date: todayLocal(), content: '학부모 상담 2건' }])
  fake.seed('work_logs', [
    { date: '2026-11-25', title: '가장 오래된 기록', memo: '', tags: [] },
    { date: '2026-11-28', title: '체험학습 계획서 기안', memo: '', tags: [] },
    { date: '2026-11-27', title: '방과후 출석부 제출', memo: '', tags: [] },
    { date: '2026-11-26', title: '교과협의회', memo: '', tags: [] },
  ])
})

describe('HomePage', () => {
  it('shows only favorite approval lines', async () => {
    renderHome()
    const box = await screen.findByTestId('fav-approval')
    await waitFor(() => expect(within(box).getByText('공가')).toBeInTheDocument())
    expect(within(box).queryByText('조퇴')).not.toBeInTheDocument()
    expect(within(box).getByText('[협조] 행정실장 → 학년부장 → 교감')).toBeInTheDocument()
  })

  it('shows only favorite contacts', async () => {
    renderHome()
    const box = await screen.findByTestId('fav-contacts')
    await waitFor(() => expect(within(box).getByText(/박○○/)).toBeInTheDocument())
    expect(within(box).queryByText(/최○○/)).not.toBeInTheDocument()
  })

  it('today box shows diary and three newest logs', async () => {
    renderHome()
    const box = await screen.findByTestId('today-box')
    await waitFor(() => expect(within(box).getByText('학부모 상담 2건')).toBeInTheDocument())
    const titles = within(box).getAllByTestId('recent-log').map((e) => e.textContent)
    expect(titles).toHaveLength(3)
    expect(titles[0]).toContain('체험학습 계획서 기안')
    expect(titles.join()).not.toContain('가장 오래된 기록')
  })

  it('typing shows results and clicking navigates', async () => {
    renderHome()
    await screen.findByTestId('fav-approval')
    await userEvent.type(screen.getByPlaceholderText(/검색/), '조퇴')
    const list = await screen.findByTestId('search-results')
    await userEvent.click(within(list).getByText('조퇴'))
    expect(await screen.findByText('결재라인 화면')).toBeInTheDocument()
  })

  it('no results message', async () => {
    renderHome()
    await screen.findByTestId('fav-approval')
    await userEvent.type(screen.getByPlaceholderText(/검색/), '없는말zzz')
    expect(await screen.findByText('찾는 내용이 없어요')).toBeInTheDocument()
  })
})
