import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { Session } from '@/api/types'
import { isTokenExpired } from '@/lib/jwt'

interface SessionState {
  token: string | null
  session: Session | null
  /** Email to prefill on the login form after signing out or switching user. */
  lastEmail: string
  signIn: (session: Session) => void
  setSession: (session: Session) => void
  signOut: () => void
}

export const useSessionStore = create<SessionState>()(
  persist(
    (set, get) => ({
      token: null,
      session: null,
      lastEmail: '',
      signIn: (session) => set({ token: session.token, session }),
      setSession: (session) => set({ session }),
      signOut: () => set({ token: null, session: null, lastEmail: get().session?.user.email ?? get().lastEmail }),
    }),
    {
      name: 'pr-session',
      storage: createJSONStorage(() => localStorage),
      // Only the token survives a reload; the user is fetched again from /auth/me.
      partialize: (s) => ({ token: s.token, lastEmail: s.lastEmail }),
      onRehydrateStorage: () => (state) => {
        if (state?.token && isTokenExpired(state.token)) state.token = null
      },
    },
  ),
)

export const getToken = () => {
  const t = useSessionStore.getState().token
  return t && !isTokenExpired(t) ? t : null
}
