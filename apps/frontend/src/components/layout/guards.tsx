import { useEffect, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Navigate, Outlet, useLocation } from 'react-router'
import { isApiError } from '@/api'
import type { Permission } from '@/api/types'
import { can } from '@/domain/permissions'
import { useActor } from '@/hooks/useActor'
import { useMe, useSignOut } from '@/hooks/useApi'
import { useSessionStore } from '@/stores/session'

export function FullPageSpinner() {
  const { t } = useTranslation()
  return (
    <div className="grid min-h-screen place-items-center" role="status" aria-live="polite">
      <span className="size-8 animate-spin rounded-full border-4 border-muted border-t-primary" />
      <span className="sr-only">{t('app.loading')}</span>
    </div>
  )
}

/** Needs a valid session; fetches the user from /auth/me after a reload. */
export function RequireAuth() {
  const token = useSessionStore((s) => s.token)
  const session = useSessionStore((s) => s.session)
  const me = useMe()
  const signOut = useSignOut()
  const location = useLocation()
  const invalid = me.isError && isApiError(me.error) && me.error.status === 401

  useEffect(() => {
    if (invalid) signOut()
  }, [invalid, signOut])

  // Remember where the user was going, so login can send them back there.
  if (!token || invalid) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  if (!session) return <FullPageSpinner />
  return <Outlet />
}

/** Sends users without the permission back home, like the mockup does. */
export function RequirePermission({ permission, children }: { permission: Permission; children: ReactNode }) {
  const actor = useActor()
  if (!can(actor, permission)) return <Navigate to="/" replace />
  return children
}
