import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import ApprovalPage from '../../../src/features/approval/ApprovalPage'
import { SEED_APPROVAL_LINES } from '../../../src/lib/seed'
import { fake } from '../../helpers/mockSupabase'

vi.mock('../../../src/lib/supabase', () => import('../../helpers/mockSupabase'))

beforeEach(() => {
  fake.reset()
  fake.seed('approval_lines', SEED_APPROVAL_LINES.map((l) => ({ ...l })))
})

const rowNames = () => screen.getAllByTestId('approval-name').map((e) => e.textContent)
const rowOf = (name: string) => screen.getByText(name, { selector: '[data-testid="approval-name"]' }).closest('tr')!

describe('ApprovalPage', () => {
  it('lists lines in order with chain', async () => {
    render(<ApprovalPage />)
    await waitFor(() => expect(rowNames()).toEqual(['공가', '41조', '조퇴', '학급 운영물품', '초과근무']))
    expect(within(rowOf('학급 운영물품')).getByText('협조')).toBeInTheDocument()
    expect(within(rowOf('학급 운영물품')).getByText('행정실장')).toBeInTheDocument()
  })

  it('toggles favorite', async () => {
    render(<ApprovalPage />)
    await screen.findAllByTestId('approval-name')
    await userEvent.click(within(rowOf('공가')).getByRole('button', { name: '즐겨찾기' }))
    await waitFor(() => expect(fake.rows('approval_lines')[0].favorite).toBe(false))
  })

  it('adds a line at the end', async () => {
    render(<ApprovalPage />)
    await screen.findAllByTestId('approval-name')
    await userEvent.click(screen.getByRole('button', { name: '+ 결재라인 추가' }))
    const dialog = screen.getByRole('dialog')
    await userEvent.type(within(dialog).getByLabelText('이름'), '출장')
    await userEvent.type(within(dialog).getByLabelText('단계 1 직위'), '교무부장')
    await userEvent.click(within(dialog).getByRole('button', { name: '+ 단계 추가' }))
    await userEvent.type(within(dialog).getByLabelText('단계 2 직위'), '교감')
    await userEvent.selectOptions(within(dialog).getByLabelText('단계 1 종류'), '협조')
    await userEvent.click(within(dialog).getByRole('button', { name: '저장' }))
    await waitFor(() => expect(fake.rows('approval_lines')).toHaveLength(6))
    expect(fake.rows('approval_lines')[5]).toMatchObject({
      name: '출장',
      sort_order: 5,
      steps: [
        { role: '교무부장', type: '협조' },
        { role: '교감', type: '결재' },
      ],
    })
    expect(await screen.findByText('출장')).toBeInTheDocument()
  })

  it('does not save without a name', async () => {
    render(<ApprovalPage />)
    await screen.findAllByTestId('approval-name')
    await userEvent.click(screen.getByRole('button', { name: '+ 결재라인 추가' }))
    expect(within(screen.getByRole('dialog')).getByRole('button', { name: '저장' })).toBeDisabled()
  })

  it('moves a line up', async () => {
    render(<ApprovalPage />)
    await screen.findAllByTestId('approval-name')
    await userEvent.click(within(rowOf('41조')).getByRole('button', { name: '위로' }))
    await waitFor(() => expect(rowNames().slice(0, 2)).toEqual(['41조', '공가']))
    const byName = Object.fromEntries(fake.rows('approval_lines').map((r) => [r.name, r.sort_order]))
    expect(byName['41조']).toBe(0)
    expect(byName['공가']).toBe(1)
  })

  it('moves correctly when sort_order has gaps', async () => {
    fake.reset()
    fake.seed('approval_lines', [
      { ...SEED_APPROVAL_LINES[0], sort_order: 0 },
      { ...SEED_APPROVAL_LINES[1], sort_order: 5 },
      { ...SEED_APPROVAL_LINES[2], sort_order: 6 },
      { ...SEED_APPROVAL_LINES[3], sort_order: 7 },
    ])
    render(<ApprovalPage />)
    await screen.findAllByTestId('approval-name')
    await userEvent.click(within(rowOf('학급 운영물품')).getByRole('button', { name: '위로' }))
    await waitFor(() => expect(rowNames()).toEqual(['공가', '41조', '학급 운영물품', '조퇴']))
  })

  it('edits an existing line', async () => {
    render(<ApprovalPage />)
    await screen.findAllByTestId('approval-name')
    await userEvent.click(within(rowOf('조퇴')).getByRole('button', { name: '수정' }))
    const dialog = screen.getByRole('dialog')
    await userEvent.type(within(dialog).getByLabelText('메모'), '에듀파인 복무')
    await userEvent.click(within(dialog).getByRole('button', { name: '저장' }))
    await waitFor(() => expect(fake.rows('approval_lines')[2].memo).toBe('에듀파인 복무'))
    expect(fake.rows('approval_lines')).toHaveLength(5)
  })

  it('deletes after confirm', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    render(<ApprovalPage />)
    await screen.findAllByTestId('approval-name')
    await userEvent.click(within(rowOf('초과근무')).getByRole('button', { name: '삭제' }))
    await waitFor(() => expect(fake.rows('approval_lines')).toHaveLength(4))
  })

  it('search filters by name or role', async () => {
    render(<ApprovalPage />)
    await screen.findAllByTestId('approval-name')
    await userEvent.type(screen.getByPlaceholderText('검색'), '행정실장')
    expect(rowNames()).toEqual(['학급 운영물품'])
  })
})
