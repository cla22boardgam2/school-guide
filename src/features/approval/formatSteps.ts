import type { ApprovalStep } from '../../lib/types'

export function formatSteps(steps: ApprovalStep[]): string {
  return steps
    .filter((s) => s.role.trim())
    .map((s) => (s.type === '협조' ? `[협조] ${s.role.trim()}` : s.role.trim()))
    .join(' → ')
}
