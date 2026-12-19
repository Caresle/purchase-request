import type { Permission, Role, User } from '@/api/types'

export interface PermissionInfo {
  id: Permission
  label: string
  group: 'Requests' | 'Approvals' | 'ERP' | 'Administration'
}

export const PERMISSION_INFO: PermissionInfo[] = [
  { id: 'create_request', label: 'Create and submit purchase requests', group: 'Requests' },
  { id: 'view_all', label: 'See requests from every department', group: 'Requests' },
  { id: 'approve_l1', label: 'Approve as manager (level 1)', group: 'Approvals' },
  { id: 'approve_l2', label: 'Approve as director (level 2, above the limit)', group: 'Approvals' },
  { id: 'retry_erp', label: 'Retry failed ERP syncs', group: 'ERP' },
  { id: 'settings', label: 'Change approval rules and ERP settings', group: 'Administration' },
  { id: 'manage_users', label: 'Add, edit and deactivate users', group: 'Administration' },
  { id: 'manage_roles', label: 'Edit roles and permissions', group: 'Administration' },
]

export const ADMIN_ROLE_ID = 'admin'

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
