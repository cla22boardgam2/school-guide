import type { ApprovalStep } from '../../lib/types'
import './approval.css'

export default function StepChain({ steps }: { steps: ApprovalStep[] }) {
  const list = steps.filter((s) => s.role.trim())
  return (
    <span className="chain">
      {list.map((s, i) => (
        <span key={i} className="chain-item">
          {i > 0 && <span className="chain-arrow" aria-hidden>→</span>}
          <span className={'chain-step' + (s.type === '협조' ? ' coop' : '')}>
            {s.type === '협조' && <span className="coop-badge">협조</span>}
            <span>{s.role}</span>
          </span>
        </span>
      ))}
    </span>
  )
}
