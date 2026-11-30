import { useEffect, type ReactNode } from 'react'
import './modal.css'

type Props = { title: string; onClose: () => void; children: ReactNode }

// 바깥을 눌러도 닫히지 않는다 (쓰던 글이 날아가지 않게). 닫기 버튼이나 Esc 로 닫는다.
export default function Modal({ title, onClose, children }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="modal-backdrop">
      <div className="modal" role="dialog" aria-label={title}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button type="button" className="btn icon" aria-label="닫기" onClick={onClose}>
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
