import { supabase } from './supabase'
import type { ApprovalLine, ApprovalStep } from './types'

const s = (role: string, type: ApprovalStep['type'] = '결재'): ApprovalStep => ({ role, type })

export const SEED_APPROVAL_LINES: Omit<ApprovalLine, 'id' | 'created_at' | 'updated_at'>[] = [
  { name: '공가', steps: [s('학년부장'), s('교감'), s('교장')], memo: '', favorite: true, sort_order: 0 },
  { name: '41조', steps: [s('교무부장'), s('교감'), s('교장')], memo: '', favorite: true, sort_order: 1 },
  { name: '조퇴', steps: [s('학년부장'), s('교감')], memo: '', favorite: true, sort_order: 2 },
  {
    name: '학급 운영물품',
    steps: [s('행정실장', '협조'), s('학년부장'), s('교감')],
    memo: '',
    favorite: true,
    sort_order: 3,
  },
  { name: '초과근무', steps: [s('교감'), s('교장')], memo: '', favorite: true, sort_order: 4 },
]

/** 처음 로그인했을 때 한 번만 결재라인 5개를 넣는다. */
export async function seedIfNeeded(userId: string): Promise<void> {
  const { data, error } = await supabase.from('user_settings').select('*').eq('user_id', userId).maybeSingle()
  if (error) return
  if (data && (data as { seeded: boolean }).seeded) return
  const ins = await supabase.from('approval_lines').insert(SEED_APPROVAL_LINES)
  if (ins.error) return
  await supabase.from('user_settings').upsert({ user_id: userId, seeded: true }, { onConflict: 'user_id' })
}
