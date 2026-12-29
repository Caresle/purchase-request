import type { TFunction } from 'i18next'
import type { ApiError } from '@/api/errors'
import type { HistoryEntry, Permission, Role } from '@/api/types'
import { roleKey } from '@/domain/permissions'
import i18n from '.'

const BUILT_IN_ROLES = ['requester', 'manager', 'director', 'admin'] as const
type BuiltInRole = (typeof BUILT_IN_ROLES)[number]
const builtInRole = (role: Pick<Role, 'name'>) => BUILT_IN_ROLES.find((r): r is BuiltInRole => r === roleKey(role))

/** Built-in roles are translated; custom roles show the name the admin typed. */
export function roleName(t: TFunction, role: Pick<Role, 'name'> | null | undefined) {
  if (!role) return t('nav.noRole')
  const key = builtInRole(role)
  return key ? t(`roles.builtIn.${key}.name`) : role.name
}

export function roleDescription(t: TFunction, role: Pick<Role, 'name' | 'description'>) {
  const key = builtInRole(role)
  return key ? t(`roles.builtIn.${key}.description`) : role.description || t('roles.customDescription')
}

/** The known departments are translated; one added later to the database shows its name. */
export function departmentName(t: TFunction, name: string | null): string {
  if (!name) return '—'
  const key = `departments.${name}`
  return i18n.exists(key) ? (t(key as never) as string) : name
}

export const permissionLabel = (t: TFunction, p: Permission) => t(`permissions.labels.${p}`)

/**
 * "System" entries come from the mock with that English name. Empty when nobody knows who it was,
 * see joinParts.
 */
export const actorName = (t: TFunction, e: Pick<HistoryEntry, 'actorId' | 'actorName'>) =>
  e.actorId || !e.actorName ? e.actorName : t('history.system')

/** "Ana · Submitted", or only "Submitted" when the name is empty. */
export const joinParts = (...parts: string[]) => parts.filter(Boolean).join(' · ')

export const historyEvent = (t: TFunction, e: Pick<HistoryEntry, 'event'>) => t(`history.events.${e.event}`)

/** Text shown under an event: generated notes are translated, comments and PO numbers are shown as written. */
export function historyNote(t: TFunction, e: HistoryEntry): string {
  if (e.event === 'copied') return t('history.notes.copied', { from: e.params?.from ?? '' })
  if (e.event === 'escalated') return t('history.notes.escalated')
  if (e.event === 'erp_failed') {
    const reason = e.params?.reason
    return reason === 'timeout' || reason === 'vendor_inactive' ? t(`history.erpReasons.${reason}`) : t('history.erpReasons.unknown')
  }
  return e.note
}

/** Translates an error: API and validation errors carry a key, anything else falls back to its message. */
export function translateError(e: unknown, t: TFunction = i18n.t): string {
  const err = e as Partial<ApiError> & { key?: string; params?: Record<string, string> }
  if (err?.key && i18n.exists(err.key)) return t(err.key as never, err.params ?? {}) as string
  if (typeof e === 'string' && i18n.exists(e)) return t(e as never) as string
  return e instanceof Error && e.message ? e.message : t('app.genericError')
}
