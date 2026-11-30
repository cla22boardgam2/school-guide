import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import ContactsPage from '../../../src/features/contacts/ContactsPage'
import { fake } from '../../helpers/mockSupabase'

vi.mock('../../../src/lib/supabase', () => import('../../helpers/mockSupabase'))

const base = { memo: '', favorite: false }

beforeEach(() => {
  fake.reset()
  fake.seed('contacts', [
    { ...base, department: '교무실', name: '박○○', role: '교감', extension: '100' },
    { ...base, department: '행정실', name: '김○○', role: '주무관 · 계약', extension: '110' },
    { ...base, department: '3학년', name: '최○○', role: '3-1 담임', extension: '231' },
  ])
})

const names = () => screen.getAllByTestId('contact-name').map((e) => e.textContent)

describe('ContactsPage', () => {
  it('lists contacts grouped by department', async () => {
    render(<ContactsPage />)
    await waitFor(() => expect(names()).toEqual(['박○○', '김○○', '최○○']))
    expect(screen.getByRole('heading', { name: '행정실' })).toBeInTheDocument()
  })

  it('search filters', async () => {
    render(<ContactsPage />)
    await screen.findAllByTestId('contact-name')
    await userEvent.type(screen.getByPlaceholderText('이름·부서·담당 검색'), '김')
    expect(names()).toEqual(['김○○'])
    await userEvent.clear(screen.getByPlaceholderText('이름·부서·담당 검색'))
    await userEvent.type(screen.getByPlaceholderText('이름·부서·담당 검색'), '담임')
    expect(names()).toEqual(['최○○'])
  })

  it('tel link', async () => {
    render(<ContactsPage />)
    await screen.findAllByTestId('contact-name')
    expect(screen.getByRole('link', { name: '110' })).toHaveAttribute('href', 'tel:110')
  })

  it('adds one contact', async () => {
    render(<ContactsPage />)
    await screen.findAllByTestId('contact-name')
    await userEvent.click(screen.getByRole('button', { name: '+ 추가' }))
    const d = screen.getByRole('dialog')
    await userEvent.type(within(d).getByLabelText('부서'), '보건실')
    await userEvent.type(within(d).getByLabelText('이름'), '이○○')
    await userEvent.type(within(d).getByLabelText('내선번호'), '105')
    await userEvent.click(within(d).getByRole('button', { name: '저장' }))
    await waitFor(() => expect(fake.rows('contacts')).toHaveLength(4))
    expect(fake.rows('contacts')[3]).toMatchObject({ department: '보건실', name: '이○○', extension: '105' })
  })

  it('paste preview adds only', async () => {
    render(<ContactsPage />)
    await screen.findAllByTestId('contact-name')
    await userEvent.click(screen.getByRole('button', { name: '엑셀에서 붙여넣기' }))
    const d = screen.getByRole('dialog')
    const box = within(d).getByLabelText('엑셀에서 복사한 표')
    await userEvent.click(box)
    await userEvent.paste('부서\t이름\t직위\t내선\n보건실\t이○○\t보건교사\t105\n이상한줄\n4학년\t정○○\t4-1 담임\t241')
    expect(within(d).getByText('2명 추가 예정')).toBeInTheDocument()
    expect(within(d).getByText(/3번째 줄/)).toBeInTheDocument()
    await userEvent.click(within(d).getByRole('button', { name: '2명 등록' }))
    await waitFor(() => expect(fake.rows('contacts')).toHaveLength(5))
    expect(fake.rows('contacts').slice(0, 3).map((r) => r.name)).toEqual(['박○○', '김○○', '최○○'])
    expect(fake.calls.filter((c) => c.table === 'contacts' && (c.action === 'delete' || c.action === 'update'))).toEqual([])
  })

  it('toggles favorite', async () => {
    render(<ContactsPage />)
    await screen.findAllByTestId('contact-name')
    const row = screen.getByText('김○○').closest('tr')!
    await userEvent.click(within(row).getByRole('button', { name: '즐겨찾기' }))
    await waitFor(() => expect(fake.rows('contacts')[1].favorite).toBe(true))
  })
})
