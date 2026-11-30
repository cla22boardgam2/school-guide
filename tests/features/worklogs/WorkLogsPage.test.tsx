import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SessionContext } from '../../../src/auth/session'
import WorkLogsPage from '../../../src/features/worklogs/WorkLogsPage'
import { todayLocal } from '../../../src/lib/date'
import { fake } from '../../helpers/mockSupabase'

vi.mock('../../../src/lib/supabase', () => import('../../helpers/mockSupabase'))

function renderPage() {
  return render(
    <SessionContext.Provider value={{ session: null, userId: 'u1', signOut: async () => {} }}>
      <WorkLogsPage />
    </SessionContext.Provider>,
  )
}

beforeEach(() => {
  fake.reset()
  const [a, b] = fake.seed('work_logs', [
    { date: '2026-11-27', title: '방과후 출석부 제출', memo: '', tags: ['방과후'] },
    { date: '2026-11-28', title: '현장체험학습 계획서 기안', memo: '교감 결재 완료', tags: ['체험학습'] },
  ])
  fake.seed('work_files', [
    { work_log_id: b.id, file_name: '계획서.hwp', storage_path: `u1/${b.id}/p1.hwp`, size: 2048 },
    { work_log_id: b.id, file_name: '안전점검표.pdf', storage_path: `u1/${b.id}/p2.pdf`, size: 4096 },
    { work_log_id: a.id, file_name: '11월출석부.hwp', storage_path: `u1/${a.id}/p3.hwp`, size: 1024 },
  ])
})

const titles = () => screen.getAllByTestId('log-title').map((e) => e.textContent)

describe('WorkLogsPage', () => {
  it('lists newest first with attachments', async () => {
    renderPage()
    await waitFor(() => expect(titles()).toEqual(['현장체험학습 계획서 기안', '방과후 출석부 제출']))
    expect(screen.getByText('계획서.hwp')).toBeInTheDocument()
    expect(screen.getByText('안전점검표.pdf')).toBeInTheDocument()
  })

  it('new log defaults to today', async () => {
    renderPage()
    await screen.findAllByTestId('log-title')
    await userEvent.click(screen.getByRole('button', { name: '+ 새 기록' }))
    expect(within(screen.getByRole('dialog')).getByLabelText('날짜')).toHaveValue(todayLocal())
  })

  it('tag click filters and toggles off', async () => {
    renderPage()
    await screen.findAllByTestId('log-title')
    const bar = screen.getByTestId('tag-bar')
    await userEvent.click(within(bar).getByRole('button', { name: '#방과후' }))
    expect(titles()).toEqual(['방과후 출석부 제출'])
    await userEvent.click(within(bar).getByRole('button', { name: '#방과후' }))
    expect(titles()).toHaveLength(2)
  })

  it('creates a log with tags and uploads files', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findAllByTestId('log-title')
    await user.click(screen.getByRole('button', { name: '+ 새 기록' }))
    const d = screen.getByRole('dialog')
    await user.type(within(d).getByLabelText('제목'), '학부모 상담')
    await user.type(within(d).getByLabelText('태그'), '상담, 학부모{Enter}')
    await user.upload(within(d).getByLabelText('첨부파일'), [new File(['a'], '상담일지.hwp'), new File(['b'], '안내.pdf')])
    expect(within(d).getByText('상담일지.hwp')).toBeInTheDocument()
    await user.click(within(d).getByRole('button', { name: '저장' }))
    await waitFor(() => expect(fake.rows('work_logs')).toHaveLength(3))
    const log = fake.rows('work_logs')[2]
    expect(log).toMatchObject({ title: '학부모 상담', date: todayLocal(), tags: ['상담', '학부모'] })
    await waitFor(() => expect(fake.rows('work_files').filter((f) => f.work_log_id === log.id)).toHaveLength(2))
    expect(await screen.findByText('상담일지.hwp')).toBeInTheDocument()
  })

  it('blocks files over 20MB with a message', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findAllByTestId('log-title')
    await user.click(screen.getByRole('button', { name: '+ 새 기록' }))
    const d = screen.getByRole('dialog')
    const big = new File(['x'], '동영상.mp4')
    Object.defineProperty(big, 'size', { value: 21 * 1024 * 1024 })
    await user.upload(within(d).getByLabelText('첨부파일'), big)
    expect(within(d).getByText(/동영상\.mp4.*20MB가 넘어서 올릴 수 없어요/)).toBeInTheDocument()
  })

  it('delete log removes its files from storage', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    renderPage()
    await screen.findAllByTestId('log-title')
    const card = screen.getByText('현장체험학습 계획서 기안').closest('article')!
    const id = fake.rows('work_logs')[1].id
    await userEvent.click(within(card).getByRole('button', { name: '삭제' }))
    await waitFor(() => expect(fake.rows('work_logs')).toHaveLength(1))
    const removed = fake.storageCalls.find((c) => c.action === 'remove')!
    expect(removed.args[0]).toEqual([`u1/${id}/p1.hwp`, `u1/${id}/p2.pdf`])
  })
})
