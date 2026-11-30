import { createContext, useContext } from 'react'
import type { Session } from '@supabase/supabase-js'

export type SessionValue = { session: Session | null; userId: string | null; signOut: () => Promise<void> }

export const SessionContext = createContext<SessionValue>({
  session: null,
  userId: null,
  signOut: async () => {},
})

export function useSession(): SessionValue {
  return useContext(SessionContext)
}
