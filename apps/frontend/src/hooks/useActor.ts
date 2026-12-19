import { useMemo } from 'react'
import type { Permission } from '@/api/types'
import { can, type Actor } from '@/domain/permissions'
import { useSessionStore } from '@/stores/session'

/** The signed-in user with their permissions, or null. */
export function useActor(): Actor | null {
  const session = useSessionStore((s) => s.session)
  return useMemo(
    () => (session ? { user: session.user, permissions: new Set(session.role?.permissions ?? []) } : null),
    [session],
  )
}

export function useCan() {
  const actor = useActor()
  return (p: Permission) => can(actor, p)
}
