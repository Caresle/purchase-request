import type { Permission, Role, User } from '@/api/types'

export type PermissionGroup = 'Requests' | 'Approvals' | 'ERP' | 'Administration'

/** Display order and grouping of the permissions grid. Labels live in the translation files. */
export const PERMISSION_GROUPS: { id: Permission; group: PermissionGroup }[] = [
  { id: 'create_request', group: 'Requests' },
  { id: 'view_all', group: 'Requests' },
  { id: 'approve_l1', group: 'Approvals' },
  { id: 'approve_l2', group: 'Approvals' },
  { id: 'retry_erp', group: 'ERP' },
  { id: 'settings', group: 'Administration' },
  { id: 'manage_users', group: 'Administration' },
  { id: 'manage_roles', group: 'Administration' },
]

export const ADMIN_ROLE_ID = 'admin'

/** Built-in roles are known by name: the ids are numbers in the database. */
export const roleKey = (role: Pick<Role, 'name'>) => role.name.toLowerCase()

/** Admin always keeps manage_roles, so nobody can lock everyone out of the system. */
export const isLockedPermission = (roleId: string, permission: Permission) =>
  roleId === ADMIN_ROLE_ID && permission === 'manage_roles'

/** Who is acting: the user plus their role's permissions, resolved once. */
export interface Actor {
  user: User
  permissions: ReadonlySet<Permission>
}

export function toActor(user: User, roles: Role[]): Actor {
  const role = roles.find((r) => r.id === user.roleId)
  return { user, permissions: new Set(role?.permissions ?? []) }
}

export const can = (actor: Actor | null | undefined, permission: Permission) =>
  !!actor?.user.active && actor.permissions.has(permission)

/** Active users whose role grants a permission (used for "Waiting for …" hints). */
export function whoCan(permission: Permission, users: User[], roles: Role[]): User[] {
  return users.filter((u) => u.active && can(toActor(u, roles), permission))
}

/** Returns the role's new permission list, refusing to drop a locked permission. */
export function togglePermission(role: Role, permission: Permission, on: boolean): Permission[] {
  if (!on && isLockedPermission(role.id, permission)) return role.permissions
  const next = on
    ? [...new Set([...role.permissions, permission])]
    : role.permissions.filter((p) => p !== permission)
  return next
}
