import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { supabase } from '../../lib/supabase'

type AuthState = {
  /** True until we know whether someone is logged in (first ~100 ms). */
  loading: boolean
  session: Session | null
  user: User | null
}

const AuthContext = createContext<AuthState | null>(null)

/**
 * Tracks who is logged in and shares it with the whole app.
 * Supabase stores the session on the phone, so you stay logged in between visits.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ loading: true, session: null, user: null })

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setState({ loading: false, session: data.session, user: data.session?.user ?? null })
    })
    // Fires on login, logout and token refresh.
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setState({ loading: false, session, user: session?.user ?? null })
    })
    return () => data.subscription.unsubscribe()
  }, [])

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthState {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>')
  return value
}
