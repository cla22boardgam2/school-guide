import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import Layout from '../../src/layout/Layout'

function renderLayout() {
  return render(
    <MemoryRouter>
      <Layout />
    </MemoryRouter>,
  )
}

describe('Layout', () => {
  it('renders all menu labels', () => {
    renderLayout()
    const side = screen.getByTestId('sidebar')
    for (const label of ['홈', '결재라인', '내선번호', '사이트 계정', '비품', '업무 기록', '다이어리']) {
      expect(within(side).getByText(label)).toBeInTheDocument()
    }
  })

  it('mobile tabs include more', () => {
    renderLayout()
    const tabs = screen.getByTestId('bottom-tabs')
    expect(within(tabs).getByText('더보기')).toBeInTheDocument()
    expect(within(tabs).queryByText('비품')).not.toBeInTheDocument()
  })

  it('more menu reveals rest', async () => {
    renderLayout()
    const tabs = screen.getByTestId('bottom-tabs')
    await userEvent.click(within(tabs).getByText('더보기'))
    const more = screen.getByTestId('more-menu')
    for (const label of ['비품', '업무 기록', '다이어리', '설정']) {
      expect(within(more).getByRole('link', { name: new RegExp(label) })).toBeInTheDocument()
    }
  })
})
