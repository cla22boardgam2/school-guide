import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import Modal from '../../src/ui/Modal'

describe('Modal', () => {
  it('clicking outside does not close (typed text is kept)', () => {
    const onClose = vi.fn()
    const { container } = render(
      <Modal title="새 기록" onClose={onClose}>
        <textarea />
      </Modal>,
    )
    fireEvent.mouseDown(container.querySelector('.modal-backdrop')!)
    fireEvent.click(container.querySelector('.modal-backdrop')!)
    expect(onClose).not.toHaveBeenCalled()
  })

  it('close button and Escape close it', () => {
    const onClose = vi.fn()
    render(
      <Modal title="새 기록" onClose={onClose}>
        <textarea />
      </Modal>,
    )
    fireEvent.click(screen.getByRole('button', { name: '닫기' }))
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(2)
  })
})
