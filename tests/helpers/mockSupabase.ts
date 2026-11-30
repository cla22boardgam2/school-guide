// 사용법: 테스트 파일에서
//   vi.mock('../../src/lib/supabase', () => import('../helpers/mockSupabase'))
//   import { fake } from '../helpers/mockSupabase'
import { FakeSupabase } from './fakeSupabase'

export const fake = new FakeSupabase()
export const supabase = fake
export const supabaseConfigured = true
