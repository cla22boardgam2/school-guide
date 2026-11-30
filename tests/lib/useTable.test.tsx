import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useTable } from '../../src/lib/useTable'
import ErrorBox from '../../src/ui/ErrorBox'
import { fake } from '../helpers/mockSupabase'

vi.mock('../../src/lib/supabase', () => import('../helpers/mockSupabase'))

beforeEach(() => fake.reset())

type T = { id: string; name: string; n: number }

function Probe() {
  const t = useTable<T>('things', { orderBy: 'n', ascending: true })
  if (t.loading) return <p>loading</p>
  if (t.error) return <ErrorBox message={t.error} onRetry={t.reload} />
  return (
    <div>
      <ul>
        {t.rows.map((r) => (
          <li key={r.id}>{r.name}</li>
        ))}
      </ul>
      <button onClick={() => t.add({ name: 'c', n: 3 })}>add</button>
      <button onClick={() => t.update(t.rows[0].id, { name: 'A!' })}>upd</button>
      <button onClick={() => t.remove(t.rows[0].id)}>del</button>
    </div>
  )
}

describe('useTable', () => {
  it('loads rows in order', async () => {
    fake.seed('things', [
      { name: 'b', n: 2 },
      { name: 'a', n: 1 },
    ])
    render(<Probe />)
    await waitFor(() => expect(screen.getAllByRole('listitem').map((l) => l.textContent)).toEqual(['a', 'b']))
  })

  it('add, update, remove change the table', async () => {
    fake.seed('things', [{ name: 'a', n: 1 }])
    render(<Probe />)
    await screen.findByText('a')
    await userEvent.click(screen.getByText('add'))
    await screen.findByText('c')
    expect(fake.rows('things').map((r) => r.name)).toEqual(['a', 'c'])
    await userEvent.click(screen.getByText('upd'))
    await screen.findByText('A!')
    expect(fake.rows('things')[0].name).toBe('A!')
    await userEvent.click(screen.getByText('del'))
    await waitFor(() => expect(screen.queryByText('A!')).not.toBeInTheDocument())
    expect(fake.rows('things').map((r) => r.name)).toEqual(['c'])
  })

  it('loads more than 1000 rows', async () => {
    fake.seed('things', Array.from({ length: 1500 }, (_, i) => ({ name: 'r' + i, n: i })))
    render(<Probe />)
    await waitFor(() => expect(screen.getAllByRole('listitem')).toHaveLength(1500))
    expect(screen.getAllByRole('listitem')[1499].textContent).toBe('r1499')
  })

  it('exposes error and retries', async () => {
    fake.failSelect = 'Failed to fetch'
    render(<Probe />)
    expect(await screen.findByText('불러오지 못했어요')).toBeInTheDocument()
    expect(screen.getByText(/Failed to fetch/)).toBeInTheDocument()
    fake.failSelect = null
    fake.seed('things', [{ name: 'a', n: 1 }])
    await userEvent.click(screen.getByRole('button', { name: '다시 시도' }))
    expect(await screen.findByText('a')).toBeInTheDocument()
  })
})
