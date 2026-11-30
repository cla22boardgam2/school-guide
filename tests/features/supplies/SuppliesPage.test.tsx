import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import SuppliesPage from '../../../src/features/supplies/SuppliesPage'
import { fake } from '../../helpers/mockSupabase'

vi.mock('../../../src/lib/supabase', () => import('../../helpers/mockSupabase'))

beforeEach(() => fake.reset())

describe('SuppliesPage', () => {
  it('lists supplies with location and manager', async () => {
    fake.seed('supplies', [{ name: '실물화상기', location: '교무실 캐비닛 2번', manager: '정보부 이○○', manager_ext: '120', memo: '' }])
    render(<SuppliesPage />)
    expect(await screen.findByText('실물화상기')).toBeInTheDocument()
    expect(screen.getByText('교무실 캐비닛 2번')).toBeInTheDocument()
    expect(screen.getByText(/정보부 이○○/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '120' })).toHaveAttribute('href', 'tel:120')
  })

  it('search by location', async () => {
    fake.seed('supplies', [
      { name: '실물화상기', location: '교무실 캐비닛 2번', manager: '', manager_ext: '', memo: '' },
      { name: '구급가방', location: '보건실', manager: '', manager_ext: '', memo: '' },
    ])
    render(<SuppliesPage />)
    await screen.findByText('실물화상기')
    await userEvent.type(screen.getByPlaceholderText('물품·위치 검색'), '캐비닛')
    expect(screen.getByText('실물화상기')).toBeInTheDocument()
    expect(screen.queryByText('구급가방')).not.toBeInTheDocument()
  })

  it('adds a supply', async () => {
    render(<SuppliesPage />)
    await screen.findByText('아직 등록한 비품이 없어요')
    await userEvent.click(screen.getByRole('button', { name: '+ 비품 추가' }))
    const d = screen.getByRole('dialog')
    await userEvent.type(within(d).getByLabelText('물품 이름'), '빔프로젝터')
    await userEvent.type(within(d).getByLabelText('있는 곳'), '과학실')
    await userEvent.type(within(d).getByLabelText('담당자'), '과학부 박○○')
    await userEvent.type(within(d).getByLabelText('담당 내선'), '140')
    await userEvent.click(within(d).getByRole('button', { name: '저장' }))
    await waitFor(() => expect(fake.rows('supplies')).toHaveLength(1))
    expect(fake.rows('supplies')[0]).toMatchObject({ name: '빔프로젝터', location: '과학실', manager: '과학부 박○○', manager_ext: '140' })
  })

  it('empty state', async () => {
    render(<SuppliesPage />)
    expect(await screen.findByText('아직 등록한 비품이 없어요')).toBeInTheDocument()
  })
})
